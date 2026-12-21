'use client';

import React, { useEffect, useRef, useState } from 'react';
import { Check, Copy, Plug, X } from 'lucide-react';
import { API_URL } from '@/lib/api';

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
  const [copiedKey, setCopiedKey] = useState<'token' | 'config' | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  const mcpUrl = `${API_URL}/mcp`;
  const configSnippet = JSON.stringify(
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

  async function copyText(text: string, key: 'token' | 'config') {
    await navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1500);
  }

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="mcp-modal-title"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === dialogRef.current) onClose();
      }}
      className="m-auto w-full max-w-lg rounded-3xl border border-[#2E2925] bg-[#181614] text-[#F5F2ED] p-6 shadow-2xl"
    >
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Plug className="w-4 h-4 text-[#FF6B2C]" />
          <h2 id="mcp-modal-title" className="text-lg font-bold">
            Connect Any MCP Assistant
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-stone-400 hover:text-stone-100 hover:bg-[#221F1C]"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <p className="text-xs text-stone-400 mb-4">
        Use your per-user Bearer token to connect Claude Desktop, Cursor, or MCP Inspector to
        Twiggy’s Streamable HTTP MCP server.
      </p>

      <div className="space-y-3 text-xs">
        <div>
          <span className="text-stone-400 block mb-1">Streamable HTTP Endpoint</span>
          <div className="rounded-xl bg-[#0F0E0D] border border-[#2E2925] px-3 py-2 font-mono text-stone-200">
            {mcpUrl}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-stone-400">Your Bearer Token</span>
            <button
              type="button"
              onClick={() => copyText(token, 'token')}
              className="inline-flex items-center gap-1 text-[#FF8A54] hover:underline cursor-pointer"
            >
              {copiedKey === 'token' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedKey === 'token' ? 'Copied' : 'Copy Token'}
            </button>
          </div>
          <div className="rounded-xl bg-[#0F0E0D] border border-[#2E2925] px-3 py-2 font-mono text-stone-300 truncate">
            {token}
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <span className="text-stone-400">Client JSON Config (Cursor / MCP Inspector)</span>
            <button
              type="button"
              onClick={() => copyText(configSnippet, 'config')}
              className="inline-flex items-center gap-1 text-[#FF8A54] hover:underline cursor-pointer"
            >
              {copiedKey === 'config' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copiedKey === 'config' ? 'Copied' : 'Copy JSON'}
            </button>
          </div>
          <pre className="rounded-xl bg-[#0F0E0D] border border-[#2E2925] p-3 font-mono text-[11px] text-stone-300 overflow-x-auto">
            {configSnippet}
          </pre>
        </div>
      </div>
    </dialog>
  );
}
