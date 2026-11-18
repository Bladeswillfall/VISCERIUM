"""Optional low-cost Council routing through the OpenAI Agents SDK."""
from __future__ import annotations

import os
import json
from typing import Any

from .contracts import ContractError, parse_json_object, validate


class AgentsSDKRouterError(RuntimeError):
    """The optional SDK router was unavailable or returned an invalid decision."""


def route_task(task: str, presets: dict[str, str], config: dict[str, Any]) -> dict[str, Any]:
    if not os.environ.get("OPENAI_API_KEY"):
        raise AgentsSDKRouterError("OPENAI_API_KEY is required when Agents SDK routing is enabled.")
    try:
        from agents import Agent, ModelSettings, Runner
    except ImportError as exc:
        raise AgentsSDKRouterError("Install openai-agents to enable Agents SDK routing.") from exc

    router_model = str(config.get("router_model", "gpt-5.6-luna"))
    escalation_model = str(config.get("escalation_model", "gpt-5.6-terra"))
    router_effort = str(config.get("router_reasoning", "low"))
    escalation_effort = str(config.get("escalation_reasoning", "high"))
    output_contract = (
        "Return only one JSON object with preset, reason, risk (low|medium|high), and "
        "suggested_data_class. The preset must be one of: " + ", ".join(presets) + "."
    )
    reviewer = Agent(
        name="Council escalation reviewer",
        handoff_description="Review ambiguous, security-sensitive, destructive, or production-impacting routing requests.",
        instructions=(
            "You are the high-reasoning escalation reviewer for Council routing. "
            "Choose a safe Council preset and data class after resolving the risk. " + output_contract
        ),
        model=escalation_model,
        model_settings=ModelSettings(reasoning={"effort": escalation_effort}, max_tokens=480, verbosity="low"),
    )
    router = Agent(
        name="Council routing agent",
        instructions=(
            "Classify the request into a Council preset. Hand off only when the request is ambiguous, "
            "security-sensitive, destructive, or production-impacting; otherwise decide directly. " + output_contract
        ),
        model=router_model,
        model_settings=ModelSettings(reasoning={"effort": router_effort}, max_tokens=320, verbosity="low"),
        handoffs=[reviewer],
    )
    try:
        request = json.dumps({"mission": task, "candidates": presets}, ensure_ascii=False)
        result = Runner.run_sync(router, request, max_turns=int(config.get("max_turns", 2)))
        decision = parse_json_object(str(result.final_output))
        validate(decision, "router")
    except (ContractError, ValueError, TypeError) as exc:
        raise AgentsSDKRouterError(f"Agents SDK router returned an invalid decision: {exc}") from exc
    except Exception as exc:
        raise AgentsSDKRouterError(f"Agents SDK routing failed: {exc}") from exc
    if decision["preset"] not in presets:
        raise AgentsSDKRouterError("Agents SDK router selected an unknown preset.")
    return decision


def staff_tasks(task: str, candidates: list[dict[str, Any]], config: dict[str, Any]) -> dict[str, str]:
    if not os.environ.get("OPENAI_API_KEY"):
        raise AgentsSDKRouterError("OPENAI_API_KEY is required when Agents SDK staffing is enabled.")
    try:
        from agents import Agent, ModelSettings, Runner
    except ImportError as exc:
        raise AgentsSDKRouterError("Install openai-agents to enable Agents SDK staffing.") from exc

    staffing_model = str(config.get("model", "gpt-5.6-luna"))
    escalation_model = str(config.get("escalation_model", "gpt-5.6-terra"))
    staffing_effort = str(config.get("reasoning", "low"))
    escalation_effort = str(config.get("escalation_reasoning", "high"))
    ids = [str(item["id"]) for item in candidates]
    contract = (
        "Return only JSON: {\"assignments\":[{\"id\":task id,\"provider\":provider id}]}. "
        "Assign every task exactly once and use only providers listed for that task."
    )
    reviewer = Agent(
        name="Council staffing escalation reviewer",
        handoff_description="Review ambiguous, security-sensitive, destructive, or production-impacting staffing choices.",
        instructions=(
            "You are the high-reasoning reviewer for Council staffing. Choose the least expensive provider "
            "that is adequate for each role while preserving the provided provider boundaries. " + contract
        ),
        model=escalation_model,
        model_settings=ModelSettings(reasoning={"effort": escalation_effort}, max_tokens=640, verbosity="low"),
    )
    staffer = Agent(
        name="Council staffing agent",
        instructions=(
            "Assign Council tasks to their listed provider tiers. Prefer the lowest capable tier. Hand off "
            "only for ambiguous, security-sensitive, destructive, or production-impacting work. " + contract
        ),
        model=staffing_model,
        model_settings=ModelSettings(reasoning={"effort": staffing_effort}, max_tokens=480, verbosity="low"),
        handoffs=[reviewer],
    )
    try:
        request = json.dumps({"mission": task, "tasks": candidates}, ensure_ascii=False)
        result = Runner.run_sync(staffer, request, max_turns=int(config.get("max_turns", 2)))
        response = parse_json_object(str(result.final_output))
        assignments = response.get("assignments")
        if not isinstance(assignments, list):
            raise ValueError("staffing result is missing assignments")
        selected = {str(item["id"]): str(item["provider"]) for item in assignments if isinstance(item, dict)}
    except (ContractError, ValueError, TypeError, KeyError) as exc:
        raise AgentsSDKRouterError(f"Agents SDK staffing returned an invalid plan: {exc}") from exc
    except Exception as exc:
        raise AgentsSDKRouterError(f"Agents SDK staffing failed: {exc}") from exc
    if len(assignments) != len(ids) or len(selected) != len(ids) or set(selected) != set(ids):
        raise AgentsSDKRouterError("Agents SDK staffing did not assign every task exactly once.")
    allowed = {str(item["id"]): {str(provider["id"]) for provider in item["providers"]} for item in candidates}
    if any(provider not in allowed[task_id] for task_id, provider in selected.items()):
        raise AgentsSDKRouterError("Agents SDK staffing selected a provider outside the approved pool.")
    return selected
