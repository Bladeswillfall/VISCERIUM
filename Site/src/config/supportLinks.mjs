import siteConfig from '../../site.config.mjs';

const repoUrl = siteConfig.githubRepoUrl;
const newIssueUrl = repoUrl ? `${repoUrl}/issues/new` : '';

export const githubSupportLinks = repoUrl
  ? [
      {
        title: 'Report a site bug',
        text: 'Report pages that display incorrectly or controls that do not work.',
        href: `${newIssueUrl}?template=bug_report.yml`,
      },
      {
        title: 'Report a typo or broken link',
        text: 'Report spelling errors and links that lead to the wrong page or nowhere.',
        href: `${newIssueUrl}?template=typo_or_broken_link.yml`,
      },
      {
        title: 'Suggest a content correction',
        text: 'Report inconsistencies in the lore, unclear wording or missing context.',
        href: `${newIssueUrl}?template=content_correction.yml`,
      },
      {
        title: 'Request a feature',
        text: 'Suggest new tools or ways to make the Codex easier to use.',
        href: `${newIssueUrl}?template=feature_request.yml`,
      },
      {
        title: 'View the GitHub repository',
        text: 'Browse the source code, open issues and development history.',
        href: repoUrl,
      },
    ]
  : [];

export const monetarySupportLinks = [
  {
    icon: 'kofi',
    title: 'Ko-fi',
    text: 'One-off support for hosting, tooling, references, artwork, and continued Codex development.',
  },
  {
    icon: 'patreon',
    title: 'Patreon',
    text: 'Recurring support once VISCERIUM has a proper public supporter structure.',
  },
];

export const socialLinks = [
  {
    label: 'Bluesky',
    icon: 'bluesky',
    href: 'https://bsky.app/profile/viscerium.bsky.social',
    status: '@viscerium.bsky.social',
  },
  { label: 'Mastodon', icon: 'mastodon' },
  { label: 'Twitter / X', icon: 'twitter-x' },
  { label: 'Instagram', icon: 'instagram' },
  { label: 'Discord', icon: 'discord' },
];
