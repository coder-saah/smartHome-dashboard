#!/usr/bin/env node
// PreToolUse guard. A spec is read only as it is in the working tree, at
// specs/<module>/module.spec. Older revisions, backup copies and the retired
// AGENTS/ specs mislead the agents, so reads of them are refused.
//
// This is a guardrail against an agent wandering into stale specs, not a
// sandbox: it catches the usual routes (git history, backups, old files) and
// fails open if its input is unreadable, so it can never brick a session.
//
// Keep this file identical in both repos:
//   diff smartHome-backend/.claude/hooks/guard-spec-history.mjs \
//        smartHome-dashboard/.claude/hooks/guard-spec-history.mjs

import { readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const slash = (p) => String(p ?? '').replace(/\\/g, '/')
const unquote = (t) => t.replace(/^["']|["']$/g, '')

// The only spec files an agent may read.
const ALLOWED = [
  /(^|\/)specs\/[A-Za-z0-9_-]+\/module\.spec$/,
  /(^|\/)specs\/(README|INVARIANTS)\.md$/,
]
const RETIRED = /smart-home-app-spec|catalogue-specs/i

function isSpecish(path) {
  const p = slash(path)
  const base = p.split('/').pop() ?? ''
  if (/^module[^/]*\.spec/i.test(base) && !/\.spec\.(m|c)?[jt]sx?$/i.test(base)) return true
  if (RETIRED.test(p)) return true
  // Backup copies of the folder: specs.old/, specs-backup/, old-specs/ ...
  return /(^|\/)(specs[-_.][^/]+|[^/]*[-_.]specs)(\/|$)/i.test(p)
}
const isAllowed = (path) => ALLOWED.some((re) => re.test(slash(path)))
const isOffLimits = (path) => isSpecish(path) && !isAllowed(path)
const isGitInternals = (path) => /(^|\/)\.git(\/|$)/.test(slash(path))

const REV_LIKE = /^([0-9a-f]{7,40}|HEAD.*|@.*|.*[~^].*|.*\.\.\.?.*|refs\/.*|origin\/.*)$/i
const SCOPELESS = new Set(['.', './', '*', '**', ':/', '/', ':(top)'])
const PATCH_FLAGS = new Set(['-p', '--patch', '-u', '--cc', '-c', '-G', '-S', '--diff-merges', '--patch-with-stat'])

const HISTORY_SUBS = new Set([
  'show', 'log', 'diff', 'blame', 'annotate', 'cat-file', 'grep', 'whatchanged',
  'format-patch', 'difftool', 'archive', 'ls-tree', 'reflog', 'stash', 'notes',
  'restore', 'checkout', 'switch', 'reset', 'worktree', 'revert', 'cherry-pick', 'apply', 'am',
])
const OPTS_WITH_ARG = new Set(['-C', '-c', '--git-dir', '--work-tree', '--namespace', '--exec-path'])

function parseGit(tokens) {
  const i = tokens.findIndex((t) => /(^|\/)git(\.exe)?$/i.test(unquote(t)))
  if (i < 0) return null
  let j = i + 1
  while (j < tokens.length && unquote(tokens[j]).startsWith('-')) {
    j += OPTS_WITH_ARG.has(unquote(tokens[j])) ? 2 : 1
  }
  if (j >= tokens.length) return null
  return { sub: unquote(tokens[j]), args: tokens.slice(j + 1).map(unquote) }
}

function checkGit({ sub, args }) {
  if (!HISTORY_SUBS.has(sub)) return null

  // R1: any history/content command that names a spec path.
  if (args.some((a) => isSpecish(a) || /(^|[:/])specs(\/|$)/.test(slash(a)))) {
    return `git ${sub} on a spec path reads or rewrites spec history`
  }

  const dd = args.indexOf('--')
  const pathspec = dd >= 0 ? args.slice(dd + 1) : []
  const revs = (dd >= 0 ? args.slice(0, dd) : args).filter((a) => !a.startsWith('-') && REV_LIKE.test(a))
  const flags = new Set(args.filter((a) => a.startsWith('-')))
  const scoped =
    pathspec.length > 0 &&
    (!pathspec.some((p) => SCOPELESS.has(p)) || pathspec.some((p) => /^:(!|\(exclude\))/.test(p) && /spec/i.test(p)))

  // R2: commands that print patches or archives of old revisions without a path scope.
  const printsPatch =
    sub === 'show' || sub === 'format-patch' || sub === 'whatchanged' || sub === 'archive' ||
    (sub === 'log' && [...flags].some((f) => PATCH_FLAGS.has(f) || /^-[GS]/.test(f))) ||
    (sub === 'diff' && revs.length > 0) ||
    (sub === 'stash' && (args.includes('show') || flags.has('-p')))
  if (printsPatch && !scoped) {
    return `git ${sub} would print old revisions of every file, specs included. Scope it with a pathspec, e.g. -- src/ ':!specs'`
  }

  // R3: moving the working tree to an older revision brings an older spec with it.
  const rewrites = ['checkout', 'switch', 'reset', 'restore', 'revert', 'cherry-pick', 'am', 'apply', 'worktree']
  if (rewrites.includes(sub) || (sub === 'stash' && (args.includes('apply') || args.includes('pop')))) {
    const targets = args.map((a) => (a.startsWith('--source=') ? a.slice('--source='.length) : a))
    if (targets.some((a) => !a.startsWith('-') && REV_LIKE.test(a) && !/^HEAD$/i.test(a))) {
      return `git ${sub} to an older revision would put an older spec in the working tree`
    }
  }
  return null
}

export function decide(input) {
  const tool = input?.tool_name
  const ti = input?.tool_input ?? {}

  if (tool === 'Read') {
    const p = ti.file_path
    if (isGitInternals(p)) return 'the .git folder is not readable here'
    if (isOffLimits(p)) return `${slash(p)} is not the current spec`
    return null
  }
  if (tool === 'Grep' || tool === 'Glob') {
    const p = ti.path
    if (p && isGitInternals(p)) return 'the .git folder is not searchable here'
    if (p && isOffLimits(p)) return `${slash(p)} is not the current spec`
    return null
  }
  if (tool === 'Bash') {
    const cmd = String(ti.command ?? '')
    for (const segment of cmd.split(/&&|\|\||;|\||\n/)) {
      const tokens = segment.match(/"[^"]*"|'[^']*'|\S+/g) ?? []
      const git = parseGit(tokens)
      if (git) {
        const why = checkGit(git)
        if (why) return why
        continue
      }
      const bad = tokens.map(unquote).find((t) => !t.startsWith('-') && isOffLimits(t))
      if (bad) return `${slash(bad)} is not the current spec`
    }
  }
  return null
}

function main() {
  let input
  try {
    input = JSON.parse(readFileSync(0, 'utf8'))
  } catch {
    process.exit(0) // fail open
  }
  const why = decide(input)
  if (!why) process.exit(0)
  process.stderr.write(
    `Blocked by the spec guard: ${why}.\n` +
      'Specs are read only as they exist now, at specs/<module>/module.spec. Older revisions, ' +
      'backups and the retired AGENTS/ specs are off limits because stale specs cause wrong fixes. ' +
      'If you think you need history, stop and ask the owner.\n',
  )
  process.exit(2)
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main()
