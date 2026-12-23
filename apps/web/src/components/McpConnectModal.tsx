'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Plug, X } from 'lucide-react';
import { API_URL } from '@/lib/api';

type ClientTab = 'single' | 'claude' | 'cursor' | 'query' | 'headers';

function CopyButton({
  copied,
  onCopy,
  label = 'Copy',
}: {
  copied: boolean;
  onCopy: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onCopy}
      className="inline-flex items-center gap-1 text-[#EA580C] font-semibold hover:underline cursor-pointer shrink-0"
    >
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
      {copied ? 'Copied' : label}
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
  const [tab, setTab] = useState<ClientTab>('single');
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
  const queryUrl = `${mcpUrl}?token=${encodeURIComponent(token)}`;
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

  const curlSnippet = `curl -X POST "${singleUrl}" -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`;

  async function copyText(text: string, key: string) {
    await navigator.clipboard?.writeText(text).catch(() => {});
    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    setCopiedKey(key);
    copyTimerRef.current = setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mcp-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-xl rounded-3xl border border-[#E5E2DC] bg-white text-zinc-900 p-6 shadow-xl"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Plug className="w-4 h-4 text-[#EA580C]" />
          <h2 id="mcp-modal-title" className="text-lg font-bold">
            Connect Any AI Tool (MCP)
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-900 hover:bg-[#F3F2EE] cursor-pointer"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-zinc-600 mb-3">
        Choose the connection method your AI platform supports — no Bearer header required.
      </p>

      {isLocalhost && (
        <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-900">
          <strong>Cloud AI tools (ChatGPT, Zapier, Make):</strong> Use a public HTTPS URL (deployed server or <code>cloudflared</code> / <code>ngrok</code>) instead of <code>localhost</code>.
        </div>
      )}

      {/* Connection Method Tabs */}
      <div className="flex flex-wrap gap-1.5 mb-4">
        {[
          { id: 'single', label: 'Single URL (No Auth)' },
          { id: 'claude', label: 'Claude Desktop (npx)' },
          { id: 'cursor', label: 'Cursor / Windsurf' },
          { id: 'query', label: 'Query Param' },
          { id: 'headers', label: 'API Key / Basic / Bearer' },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as ClientTab)}
            className={`px-3 py-1.5 rounded-full text-xs border transition cursor-pointer ${
              tab === item.id
                ? 'bg-zinc-900 text-white border-zinc-900 font-medium'
                : 'bg-white text-zinc-600 border-zinc-200 hover:text-zinc-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab === 'single' && (
        <div className="space-y-3 text-xs">
          <p className="text-zinc-600">
            Best for <strong>ChatGPT</strong>, <strong>Zapier</strong>, <strong>Make</strong>, <strong>n8n</strong>, and tools without header auth. Set authentication to <strong>None</strong> and paste this single URL:
          </p>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-zinc-600 font-medium">Path-Token MCP URL</span>
              <CopyButton copied={copiedKey === 'single'} onCopy={() => copyText(singleUrl, 'single')} label="Copy URL" />
            </div>
            <div className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2.5 font-mono text-[11px] text-zinc-900 break-all">
              {singleUrl}
            </div>
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-zinc-600 font-medium">Quick test (cURL)</span>
              <CopyButton copied={copiedKey === 'curl'} onCopy={() => copyText(curlSnippet, 'curl')} label="Copy cURL" />
            </div>
            <pre className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] p-2.5 font-mono text-[10px] text-zinc-800 overflow-x-auto">
              {curlSnippet}
            </pre>
          </div>
        </div>
      )}

      {tab === 'claude' && (
        <div className="space-y-3 text-xs">
          <p className="text-zinc-600">
            For desktop apps that only support local <strong>stdio</strong> MCP servers (uses <code>mcp-remote</code> bridge, no headers needed):
          </p>
          <div className="flex items-center justify-between mb-1">
            <span className="text-zinc-600 font-medium">claude_desktop_config.json</span>
            <CopyButton copied={copiedKey === 'claude'} onCopy={() => copyText(claudeBridgeConfig, 'claude')} label="Copy JSON" />
          </div>
          <pre className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] p-3 font-mono text-[11px] text-zinc-800 overflow-x-auto">
            {claudeBridgeConfig}
          </pre>
        </div>
      )}

      {tab === 'cursor' && (
        <div className="space-y-3 text-xs">
          <div className="flex items-center justify-between mb-1">
            <span className="text-zinc-600 font-medium">
              Streamable HTTP Config (Cursor / Windsurf / MCP Inspector)
            </span>
            <CopyButton copied={copiedKey === 'cursor'} onCopy={() => copyText(cursorConfig, 'cursor')} label="Copy JSON" />
          </div>
          <pre className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] p-3 font-mono text-[11px] text-zinc-800 overflow-x-auto">
            {cursorConfig}
          </pre>
        </div>
      )}

      {tab === 'query' && (
        <div className="space-y-3 text-xs">
          <p className="text-zinc-600">
            For platforms that pass credentials as a URL query parameter (<code>?token=</code>):
          </p>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-zinc-600 font-medium">Query-Token MCP URL</span>
              <CopyButton copied={copiedKey === 'query'} onCopy={() => copyText(queryUrl, 'query')} label="Copy URL" />
            </div>
            <div className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2.5 font-mono text-[11px] text-zinc-900 break-all">
              {queryUrl}
            </div>
          </div>
        </div>
      )}

      {tab === 'headers' && (
        <div className="space-y-3 text-xs">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-zinc-600 font-medium">Base MCP Endpoint</span>
              <CopyButton copied={copiedKey === 'url'} onCopy={() => copyText(mcpUrl, 'url')} label="Copy URL" />
            </div>
            <div className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2 font-mono text-[11px] text-zinc-900">
              {mcpUrl}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-zinc-600 font-medium">Your Token</span>
              <CopyButton copied={copiedKey === 'token'} onCopy={() => copyText(token, 'token')} label="Copy Token" />
            </div>
            <div className="rounded-xl bg-[#F3F2EE] border border-[#E5E2DC] px-3 py-2 font-mono text-[11px] text-zinc-800 truncate">
              {token}
            </div>
          </div>

          <div className="rounded-xl bg-zinc-50 border border-zinc-200 p-3 space-y-1.5 text-[11px] text-zinc-700">
            <p className="font-semibold text-zinc-900">Accepted Header Formats:</p>
            <p>• <strong>API Key:</strong> <code>x-api-key: &lt;token&gt;</code></p>
            <p>• <strong>MCP Token Header:</strong> <code>x-mcp-token: &lt;token&gt;</code></p>
            <p>• <strong>Bearer Auth:</strong> <code>Authorization: Bearer &lt;token&gt;</code></p>
            <p>• <strong>Basic Auth:</strong> Username <code>twiggy</code>, Password <code>&lt;token&gt;</code></p>
          </div>
        </div>
      )}
    </dialog>
  );
}
