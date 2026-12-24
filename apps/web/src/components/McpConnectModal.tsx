'use client';

import React, { useEffect, useRef, useState } from 'react';
import {
  Bot,
  Check,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  KeyRound,
  Plug,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import { API_URL } from '@/lib/api';
import { ChatGPTIcon } from './ChatGPTIcon';

type AgentPlatform = 'chatgpt' | 'claude' | 'ide' | 'custom';

function CopyBtn({
  copied,
  onClick,
  label = 'Copy',
  variant = 'outline',
}: {
  copied: boolean;
  onClick: () => void;
  label?: string;
  variant?: 'outline' | 'primary';
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition cursor-pointer shrink-0 ${
        variant === 'primary'
          ? 'bg-[var(--accent-primary,#EA580C)] hover:bg-[var(--accent-hover,#DC4C07)] text-white shadow-xs'
          : 'border border-zinc-200 bg-white hover:bg-zinc-50 text-zinc-800'
      }`}
    >
      {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
      {copied ? 'Copied!' : label}
    </button>
  );
}

export function McpConnectModal({
  open,
  token,
  onClose,
}: {
  open: boolean;
  token: string;
  onClose: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [platform, setPlatform] = useState<AgentPlatform>('chatgpt');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const origin =
    API_URL || (typeof window !== 'undefined' ? window.location.origin : '');
  const mcpUrl = `${origin}/mcp`;
  const singleUrl = `${mcpUrl}/${encodeURIComponent(token)}`;
  const authUrl = `${origin}/oauth/authorize`;
  const tokenUrl = `${origin}/oauth/token`;
  const registerUrl = `${origin}/oauth/register`;
  const isLocalhost = origin.includes('localhost') || origin.includes('127.0.0.1');

  const claudeBridgeConfig = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          command: 'npx',
          args: ['-y', 'mcp-remote', singleUrl],
        },
      },
    },
    null,
    2,
  );

  const cursorConfig = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token}`,
          },
        },
      },
    },
    null,
    2,
  );

  const vscodeInstallUri = `vscode:mcp/install?${encodeURIComponent(
    JSON.stringify({
      name: 'twiggy-genie',
      type: 'http',
      url: mcpUrl,
      headers: { Authorization: `Bearer ${token}` },
    }),
  )}`;

  const curlSnippet = `curl -X POST "${singleUrl}" -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  async function copyText(text: string, key: string) {
    await navigator.clipboard?.writeText(text).catch(() => {});
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopiedKey(key);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1800);
  }

  async function handleConnectChatGPT() {
    await copyText(mcpUrl, 'chatgpt-url');
    window.open('https://chatgpt.com/#settings/Connectors', '_blank', 'noopener,noreferrer');
  }

  async function handleInstantConnectChatGPT() {
    await copyText(singleUrl, 'chatgpt-instant');
    window.open('https://chatgpt.com/#settings/Connectors', '_blank', 'noopener,noreferrer');
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mcp-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-2xl rounded-3xl border border-zinc-200 bg-white text-zinc-900 p-0 shadow-2xl overflow-hidden"
    >
      {/* Top Header */}
      <div className="px-6 py-5 border-b border-zinc-100 bg-gradient-to-r from-orange-50/70 via-white to-white flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-10 w-10 rounded-2xl bg-[var(--accent-primary,#EA580C)] text-white flex items-center justify-center shadow-sm">
            <Plug className="w-5 h-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 id="mcp-modal-title" className="text-base sm:text-lg font-bold tracking-tight">
                Connect AI Agents
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                <ShieldCheck className="w-3 h-3" /> OAuth 2.1 Ready
              </span>
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">
              Link ChatGPT, Claude, Cursor, or any MCP agent to search, order, and track food.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-2 rounded-xl text-zinc-400 hover:text-zinc-900 hover:bg-zinc-100 cursor-pointer transition"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
        {isLocalhost && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
            <strong>Localhost detected:</strong> Cloud AI agents (ChatGPT, Claude Web, Zapier) require a public HTTPS URL (your deployed Vercel URL or a <code>cloudflared</code> / <code>ngrok</code> tunnel).
          </div>
        )}

        {/* Agent Selector Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { id: 'chatgpt', name: 'ChatGPT', sub: '1-Click OAuth 2.1', icon: ChatGPTIcon },
            { id: 'claude', name: 'Claude', sub: 'Web & Desktop', icon: Bot },
            { id: 'ide', name: 'Cursor / VS Code', sub: '1-Click IDE', icon: Code2 },
            { id: 'custom', name: 'Custom / API', sub: 'n8n · Zapier · cURL', icon: Terminal },
          ].map((item) => {
            const Icon = item.icon;
            const active = platform === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setPlatform(item.id as AgentPlatform)}
                className={`p-3 rounded-2xl border text-left transition cursor-pointer ${
                  active
                    ? 'border-[var(--accent-primary,#EA580C)] bg-orange-50/60 ring-1 ring-[var(--accent-primary,#EA580C)]/30'
                    : 'border-zinc-200 bg-white hover:border-zinc-300 hover:bg-zinc-50/60'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-1.5 ${
                    active ? 'text-[var(--accent-primary,#EA580C)]' : 'text-zinc-500'
                  }`}
                />
                <div className="text-xs font-bold text-zinc-900">{item.name}</div>
                <div className="text-[11px] text-zinc-500">{item.sub}</div>
              </button>
            );
          })}
        </div>

        {/* Platform Panel */}
        {platform === 'chatgpt' && (
          <div className="rounded-2xl border border-zinc-200 bg-[#FAF9F7] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Connect with ChatGPT (OAuth 2.1)</h3>
                <p className="text-xs text-zinc-600 mt-0.5">
                  Automatic OAuth discovery &amp; Dynamic Client Registration are enabled — no manual secrets needed.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleConnectChatGPT}
                  className="btn-sheen inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold cursor-pointer shadow-sm"
                >
                  <ChatGPTIcon className="w-4 h-4 text-emerald-400" />
                  {copiedKey === 'chatgpt-url' ? 'URL Copied! Opening ChatGPT…' : '1-Click Connect ChatGPT'}
                  <ExternalLink className="w-3.5 h-3.5 opacity-75" />
                </button>
                <button
                  type="button"
                  onClick={handleInstantConnectChatGPT}
                  title="Copies a pre-authorized URL so you can select Authentication: None in ChatGPT"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-800 text-xs font-semibold cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#EA580C]" />
                  {copiedKey === 'chatgpt-instant' ? 'Pre-Auth URL Copied!' : 'Instant No-Login URL'}
                </button>
              </div>
            </div>

            {/* MCP Server URL Box */}
            <div className="rounded-xl bg-white border border-zinc-200 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                  MCP Server URL (Paste in ChatGPT)
                </span>
                <code className="text-xs font-mono text-zinc-900 break-all">{mcpUrl}</code>
              </div>
              <CopyBtn
                copied={copiedKey === 'mcp-url'}
                onClick={() => copyText(mcpUrl, 'mcp-url')}
                label="Copy URL"
                variant="primary"
              />
            </div>

            {/* Clean 3-Step Flow */}
            <ol className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <li className="rounded-xl bg-white border border-zinc-200/80 p-3">
                <span className="inline-flex h-5 w-5 rounded-full bg-orange-100 text-[#EA580C] font-bold items-center justify-center text-[11px] mb-1.5">
                  1
                </span>
                <p className="font-semibold text-zinc-900">Click Connect</p>
                <p className="text-zinc-500 mt-0.5">Copies your MCP URL and opens ChatGPT Connectors.</p>
              </li>
              <li className="rounded-xl bg-white border border-zinc-200/80 p-3">
                <span className="inline-flex h-5 w-5 rounded-full bg-orange-100 text-[#EA580C] font-bold items-center justify-center text-[11px] mb-1.5">
                  2
                </span>
                <p className="font-semibold text-zinc-900">Choose OAuth</p>
                <p className="text-zinc-500 mt-0.5">Paste the URL and select Authentication → <strong>OAuth</strong>.</p>
              </li>
              <li className="rounded-xl bg-white border border-zinc-200/80 p-3">
                <span className="inline-flex h-5 w-5 rounded-full bg-orange-100 text-[#EA580C] font-bold items-center justify-center text-[11px] mb-1.5">
                  3
                </span>
                <p className="font-semibold text-zinc-900">Sign In &amp; Approve</p>
                <p className="text-zinc-500 mt-0.5">Log in once on the Twiggy consent screen to start ordering.</p>
              </li>
            </ol>

            {/* Collapsible Manual OAuth & Instant No-Auth Fallback */}
            <details className="rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs group">
              <summary className="font-semibold text-zinc-700 cursor-pointer flex items-center justify-between list-none">
                <span className="inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-zinc-500" />
                  Manual OAuth Endpoints &amp; Instant No-Auth URL
                </span>
                <ChevronDown className="w-4 h-4 text-zinc-400 transition-transform group-open:rotate-180" />
              </summary>
              <div className="mt-3 pt-3 border-t border-zinc-100 space-y-2.5">
                {[
                  { label: 'Auth URL', value: authUrl, key: 'auth-url' },
                  { label: 'Token URL', value: tokenUrl, key: 'token-url' },
                  { label: 'Registration URL (DCR)', value: registerUrl, key: 'reg-url' },
                  { label: 'Instant No-Auth URL (select Auth: None)', value: singleUrl, key: 'single-url' },
                ].map((row) => (
                  <div key={row.key} className="flex items-center justify-between gap-2 rounded-lg bg-zinc-50 px-3 py-2 border border-zinc-200/70">
                    <div className="min-w-0">
                      <span className="text-[10px] font-medium text-zinc-500 block">{row.label}</span>
                      <code className="text-[11px] font-mono text-zinc-900 break-all">{row.value}</code>
                    </div>
                    <CopyBtn copied={copiedKey === row.key} onClick={() => copyText(row.value, row.key)} />
                  </div>
                ))}
              </div>
            </details>
          </div>
        )}

        {platform === 'claude' && (
          <div className="rounded-2xl border border-zinc-200 bg-[#FAF9F7] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Connect with Claude</h3>
                <p className="text-zinc-600 mt-0.5">
                  Use the OAuth MCP URL for Claude.ai Integrations, or copy the config for Claude Desktop.
                </p>
              </div>
              <a
                href="https://claude.ai/settings/integrations"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white font-semibold"
              >
                Open Claude Integrations <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="rounded-xl bg-white border border-zinc-200 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                  Claude Web / OAuth URL
                </span>
                <code className="text-xs font-mono text-zinc-900 break-all">{mcpUrl}</code>
              </div>
              <CopyBtn
                copied={copiedKey === 'claude-url'}
                onClick={() => copyText(mcpUrl, 'claude-url')}
                label="Copy URL"
                variant="primary"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-zinc-700">Claude Desktop (claude_desktop_config.json)</span>
                <CopyBtn
                  copied={copiedKey === 'claude-json'}
                  onClick={() => copyText(claudeBridgeConfig, 'claude-json')}
                  label="Copy JSON"
                />
              </div>
              <pre className="rounded-xl bg-white border border-zinc-200 p-3 font-mono text-[11px] text-zinc-800 overflow-x-auto">
                {claudeBridgeConfig}
              </pre>
            </div>
          </div>
        )}

        {platform === 'ide' && (
          <div className="rounded-2xl border border-zinc-200 bg-[#FAF9F7] p-5 space-y-4 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-bold text-zinc-900">Cursor, Windsurf &amp; VS Code</h3>
                <p className="text-zinc-600 mt-0.5">
                  Install directly in VS Code or paste into your IDE&apos;s <code>mcp.json</code>.
                </p>
              </div>
              <a
                href={vscodeInstallUri}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[var(--accent-primary,#EA580C)] hover:bg-[var(--accent-hover,#DC4C07)] text-white font-semibold"
              >
                Install in VS Code <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="font-semibold text-zinc-700">mcp.json Configuration</span>
                <CopyBtn
                  copied={copiedKey === 'cursor-json'}
                  onClick={() => copyText(cursorConfig, 'cursor-json')}
                  label="Copy JSON"
                  variant="primary"
                />
              </div>
              <pre className="rounded-xl bg-white border border-zinc-200 p-3 font-mono text-[11px] text-zinc-800 overflow-x-auto">
                {cursorConfig}
              </pre>
            </div>
          </div>
        )}

        {platform === 'custom' && (
          <div className="rounded-2xl border border-zinc-200 bg-[#FAF9F7] p-5 space-y-3 text-xs">
            <div>
              <h3 className="text-sm font-bold text-zinc-900">Custom Agents, Zapier, Make, n8n &amp; cURL</h3>
              <p className="text-zinc-600 mt-0.5">
                Connect using the single token-embedded URL (no headers needed) or standard Bearer auth.
              </p>
            </div>

            <div className="rounded-xl bg-white border border-zinc-200 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                  Single-URL MCP Endpoint (No Auth Header Required)
                </span>
                <code className="text-[11px] font-mono text-zinc-900 break-all">{singleUrl}</code>
              </div>
              <CopyBtn
                copied={copiedKey === 'custom-single'}
                onClick={() => copyText(singleUrl, 'custom-single')}
                label="Copy URL"
                variant="primary"
              />
            </div>

            <div className="rounded-xl bg-white border border-zinc-200 p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 block">
                  Bearer Token
                </span>
                <code className="text-[11px] font-mono text-zinc-900 break-all">{token}</code>
              </div>
              <CopyBtn
                copied={copiedKey === 'custom-token'}
                onClick={() => copyText(token, 'custom-token')}
                label="Copy Token"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="font-semibold text-zinc-700">Quick cURL Test</span>
                <CopyBtn
                  copied={copiedKey === 'curl'}
                  onClick={() => copyText(curlSnippet, 'curl')}
                  label="Copy cURL"
                />
              </div>
              <pre className="rounded-xl bg-white border border-zinc-200 p-3 font-mono text-[10px] text-zinc-800 overflow-x-auto">
                {curlSnippet}
              </pre>
            </div>
          </div>
        )}
      </div>
    </dialog>
  );
}
