from __future__ import annotations

import copy
import json
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from council_runtime.config import apply_role_capabilities, policies, registry
from council_runtime.contracts import validate
from council_runtime.laya import LayaError, recommend_preset
from council_runtime.mission import (build_mission, chair_synthesis, create_run,
                                     execute_run, render_report, set_specialist_provider, staff_mission)
from council_runtime.routing import candidate_descriptions, heuristic, route


BRIEF = 'verify access to design mcps for web/ui/ux as recently provided in herdr upgrade via codex.'


class RoutingTests(unittest.TestCase):
    def setUp(self):
        self.r = registry()
        self.p = policies()
        self.p['laya']['enabled'] = False
        self.p['routing']['agents_sdk']['enabled'] = False

    def test_intent_regressions_and_no_writer_leak(self):
        cases = [
            (BRIEF, 'capability_check'),
            ('Verify access to design MCPs for UI UX', 'capability_check'),
            ('Confirm MCP availability', 'capability_check'),
            ('Check available MCP connections', 'capability_check'),
            ('Probe the Playwright MCP', 'capability_check'),
            ('Verify that Inspo is reachable', 'capability_check'),
            ('Can Scout use Inspo?', 'capability_check'),
            ('Research five navigation examples. Do not modify the website.', 'design_research'),
            ('Compare typography references and propose improvements', 'design_research'),
            ('Research UI references and implement the navigation', 'frontend'),
            ('Please build an Astro UI component', 'frontend'),
            ('Review UI keyboard focus', 'ui_review'),
            ('Verify the browser menu opens', 'ui_review'),
            ('Check the browser menu works', 'ui_review'),
            ('Check user access to the frontend admin page', 'ui_review'),
            ('Test keyboard accessibility', 'ui_review'),
            ('Review the MCP integration architecture', 'architecture'),
            ('Design API boundaries', 'architecture'),
            ('Implement the backend service architecture', 'backend'),
            ('Improve UI navigation. Do not make any code changes.', 'ui_review'),
            ('Run a supply-chain review', 'dependency_review'),
        ]
        for task, expected in cases:
            with self.subTest(task=task):
                decision = route(task, self.r, self.p)
                self.assertEqual(decision['preset'], expected)
                mission = build_mission(task, expected, 'public', self.r, routing=decision)
                if expected in {'capability_check', 'design_research', 'ui_review', 'review', 'architecture', 'dependency_review'}:
                    self.assertFalse(any(t['mode'] == 'writer' for t in mission['tasks']))
                else:
                    self.assertTrue(any(t['mode'] == 'writer' for t in mission['tasks']))

    def test_capability_checks_cannot_be_misrouted_or_call_model_routers(self):
        with patch('council_runtime.routing.recommend_preset') as laya, patch('council_runtime.routing.route_task') as sdk:
            decision = route(BRIEF, self.r, self.p)
        laya.assert_not_called()
        sdk.assert_not_called()
        self.assertEqual(decision['routing_context']['candidates'], ['capability_check'])
        self.assertEqual(set(decision['routing_context']['required_mcps']), {'inspo', 'awwwards', 'ui_skills', 'playwright'})
        for preset in ('architecture', 'frontend'):
            with self.assertRaisesRegex(ValueError, 'cannot cover'):
                build_mission(BRIEF, preset, 'public', self.r)

    def test_architecture_planning_cannot_become_implementation(self):
        self.p['laya']['enabled'] = True
        with patch('council_runtime.routing.recommend_preset', return_value={**heuristic('Design API boundaries'), 'preset':'backend'}):
            decision=route('Design API boundaries',self.r,self.p)
        self.assertEqual(decision['preset'],'architecture')
        self.assertNotIn('backend',decision['routing_context']['candidates'])

    def test_named_tools_only_staff_authorised_owners(self):
        mission = build_mission('Verify access to Inspo', 'capability_check', 'public', self.r)
        self.assertEqual([(t['role'], t['probe_mcps']) for t in mission['tasks']], [('scout', ['inspo'])])
        before = copy.deepcopy(self.r['roles'])
        self.r['roles']['architect']['routing_keywords'] = ['inspo', 'verify', 'access']
        decision = route('Verify access to Inspo', self.r, self.p)
        self.assertEqual(decision['preset'], 'capability_check')
        self.assertEqual(self.r['roles']['architect']['mcps'], before['architect']['mcps'])

    def test_no_suitable_workflow_reports_gap_instead_of_granting_tools(self):
        self.r['roles']['scout']['mcps'] = []
        with self.assertRaisesRegex(ValueError, 'No existing Council workflow'):
            route('Verify access to Inspo', self.r, self.p)

    def test_laya_gets_capability_descriptions_and_rejects_ineligible_choice(self):
        task = 'Review UI keyboard focus'
        candidates, matched = candidate_descriptions(task, self.r, 'ui_review')
        self.assertIn('ui_review', candidates)
        self.assertIn('keyboard', matched)
        self.assertLessEqual(len(candidates), 6)
        self.assertIn('playwright (configured, runtime unverified)', candidates['ui_review'])
        self.assertIn('Skills:', candidates['ui_review'])
        self.assertNotIn('frontend', candidates)
        self.assertNotIn('capability_check', candidates)
        response = {'answers': {'selected': {'choice': 'ui_review', 'probabilities': {'ui_review': 0.9}}}}
        with patch('council_runtime.laya._predict', return_value=response) as predict:
            result = recommend_preset(task, candidates, {'enabled': True}, heuristic(task))
        self.assertEqual(result['preset'], 'ui_review')
        self.assertEqual(predict.call_args.args[0]['candidates'], candidates)
        self.p['laya']['enabled'] = True
        with patch('council_runtime.routing.recommend_preset', return_value={**heuristic(task), 'preset': 'frontend'}):
            result = route(task, self.r, self.p)
        self.assertEqual(result['preset'], 'ui_review')
        self.assertTrue(any('Read-only' in item for item in result['routing_context']['rejected']))

    def test_external_and_sdk_choices_use_the_same_constraints(self):
        task = 'Review UI keyboard focus'
        bad = {'preset':'frontend', 'reason':'wrong', 'risk':'low', 'suggested_data_class':'internal'}
        external = type('Process', (), {'returncode':0, 'stdout':json.dumps(bad)})()
        self.p['routing']['agents_sdk']['enabled'] = True
        with patch.dict('os.environ', {self.p['routing']['external_router_env']:'router'}), patch('council_runtime.routing.subprocess.run', return_value=external), patch('council_runtime.routing.route_task', return_value=bad) as sdk:
            result = route(task, self.r, self.p)
        self.assertEqual(result['preset'], 'ui_review')
        self.assertEqual(len(result['routing_context']['rejected']), 3)
        self.assertNotIn('frontend', sdk.call_args.args[1])

    def test_bad_keywords_fail_registry_load(self):
        assignments = {'roles':{name:{'skills':role['core_skills'],'mcps':role['mcps']} for name,role in self.r['roles'].items()}}
        self.r['roles']['scout']['routing_keywords'] = ['']
        with self.assertRaisesRegex(ValueError, 'routing_keywords'):
            apply_role_capabilities(self.r, assignments)


class NativeWorkflowTests(unittest.TestCase):
    def setUp(self):
        self.r, self.p = registry(), policies()
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.base = Path(self.temp.name)

    def report(self, role, config, **kwargs):
        names = config['roles'][role]['mcps']
        return {'role':role,'provider':'codex_default','mcps':[{'name':name,'configured':True,'assigned':True,'discovered':True,'invoked':True,'calls':[{'tool':'search','passed':True}],'detail':'Read-only probe succeeded'} for name in names], 'isolation':'pass','isolation_detail':'No outside tools', 'required_failures':[], 'coverage':dict.fromkeys(('assigned','configured','discovered','invoked'),len(names))}

    def run_check(self, task='Verify access to Inspo', data_class='public', **kwargs):
        with patch('council_runtime.mission.runs_dir', return_value=self.base):
            rd=create_run(task,'capability_check',data_class,self.r)
        staff_mission(rd,self.r,self.p)
        execute_run(rd,self.r,self.p,**kwargs)
        return rd

    def test_native_workflow_probes_once_without_models_and_saves_evidence(self):
        with patch('council_runtime.probes.probe_role', side_effect=self.report) as probe, patch('council_runtime.mission.invoke') as model:
            rd=self.run_check()
            decision=chair_synthesis(rd,self.r,self.p)
        model.assert_not_called()
        self.assertEqual(probe.call_count,1)
        self.assertEqual(decision['status'],'complete')
        evidence=json.loads((rd/'T001-capabilities.json').read_text())
        self.assertEqual([row['name'] for row in evidence['mcps']],['inspo'])
        self.assertEqual(json.loads((rd/'mission.json').read_text())['staffing']['source'],'native_probes')
        self.assertIn('native_probe',render_report(rd))
        validate(decision,'chair')

    def test_environment_failure_is_unverified_and_does_not_request_global_install(self):
        report={'role':'scout','mcps':[],'isolation':'unverified','isolation_detail':'No inventory','error':'No usable temporary directory'}
        with patch('council_runtime.probes.probe_role',return_value=report):
            rd=self.run_check()
            decision=chair_synthesis(rd,self.r,self.p)
        self.assertEqual(decision['status'],'needs_human')
        self.assertNotIn('unavailable in the active Codex profile',json.dumps(decision))
        self.assertIn('Do not widen',json.dumps(decision))

    def test_discovery_only_never_claims_invocation(self):
        report=self.report('test_engineer',self.r)
        report['mcps'][0].update(invoked=False,calls=[])
        with patch('council_runtime.probes.probe_role',return_value=report):
            rd=self.run_check('Probe the Playwright MCP')
            decision=chair_synthesis(rd,self.r,self.p)
        self.assertEqual(decision['status'],'partial')
        self.assertIn('invocation not exercised',json.dumps(decision))

    def test_sensitive_data_and_mock_modes_never_contact_mcps(self):
        for data_class,options in [('secret',{}),('customer_pii',{}),('confidential',{}),('public',{'mock_all':True})]:
            with self.subTest(data_class=data_class,options=options), patch('council_runtime.probes.probe_role') as probe:
                rd=self.run_check(data_class=data_class,**options)
                decision=chair_synthesis(rd,self.r,self.p)
            probe.assert_not_called()
            self.assertEqual(decision['status'],'needs_human')

    def test_removing_required_owner_is_rejected_before_execution(self):
        with patch('council_runtime.mission.runs_dir',return_value=self.base):
            rd=create_run(BRIEF,'capability_check','public',self.r)
        path=rd/'mission.json';mission=json.loads(path.read_text())
        mission['tasks']=mission['tasks'][1:]
        path.write_text(json.dumps(mission))
        with patch('council_runtime.probes.probe_role') as probe, self.assertRaisesRegex(ValueError,'tool owners'):
            execute_run(rd,self.r,self.p)
        probe.assert_not_called()

    def test_native_probe_group_review_disables_model_changes(self):
        import io
        from contextlib import redirect_stdout
        from council_runtime.tui import _staffing_review
        with patch('council_runtime.mission.runs_dir',return_value=self.base):
            rd=create_run('Verify access to Inspo','capability_check','public',self.r)
        with self.assertRaisesRegex(ValueError,'do not use model staffing'):
            set_specialist_provider(rd,'T001','codex_deep',self.r)
        output=io.StringIO()
        with patch('council_runtime.tui.sys.stdin.isatty',return_value=True), patch('council_runtime.tui._clear'), patch('builtins.input',side_effect=['e','T001','','']) as keyboard, redirect_stdout(output):
            self.assertTrue(_staffing_review(rd))
        self.assertIn('native probes (no model)',output.getvalue())
        self.assertTrue(any('do not use a model' in call.args[0] for call in keyboard.call_args_list if call.args))


if __name__ == '__main__':
    unittest.main()
