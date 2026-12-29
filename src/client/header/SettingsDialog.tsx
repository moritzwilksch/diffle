import { Dialog, DialogContent } from '@/client/ui/dialog.js';
import { Button } from '@/client/ui/Button.js';
import { TextArea } from '@/client/ui/TextArea.js';
import { useEffect, useRef, useState } from 'react';
import { applySizes, readSizes, SIZES, type Size, storeSizes } from '@/client/scale.js';
import { useStore } from '@/client/store.js';
import type { BlameMode, FollowRefs } from '@/shared/protocol.js';

const FOLLOW_REFS: [FollowRefs, string][] = [
  ['on', 'Always'],
  ['auto', 'Auto (not on branches)'],
  ['off', 'Never'],
];

const BLAME: [BlameMode, string][] = [
  ['inline', 'After the current line'],
  ['gutter', 'Beside every line number'],
  ['off', 'Off'],
];

export function SettingsDialog({ onClose }: { onClose: () => void }) {
  const config = useStore((s) => s.config);
  const saveConfig = useStore((s) => s.saveConfig);
  const [text, setText] = useState(config.autoViewed.join('\n'));
  const [context, setContext] = useState(String(config.contextLines));
  const [followRefs, setFollowRefs] = useState(config.followRefs);
  const [lineWrap, setLineWrap] = useState(config.lineWrap);
  const [blame, setBlame] = useState(config.blame);
  const [sizes, setSizes] = useState(readSizes);
  const [saving, setSaving] = useState(false);
  const overrides = Object.entries(config.lspCommands).sort(([a], [b]) => a.localeCompare(b));

  const save = async () => {
    setSaving(true);
    storeSizes(sizes);
    applySizes(sizes);
    await saveConfig({
      autoViewed: text
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      contextLines: Math.max(0, Number.parseInt(context, 10) || 0),
      followRefs,
      lineWrap,
      blame,
    });
    setSaving(false);
    onClose();
  };

  // Escape closes, Enter saves unless the cursor is in the textarea, where it
  // inserts a line. Registered on window in the capture phase so the dialog
  // wins over the global keymap, which also captures Escape on document.
  const latest = useRef({ save, onClose, saving });
  latest.current = { save, onClose, saving };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        latest.current.onClose();
        return;
      }
      if (e.key === 'Enter' && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        if ((e.target as HTMLElement | null)?.tagName === 'TEXTAREA') return;
        e.preventDefault();
        e.stopPropagation();
        if (!latest.current.saving) void latest.current.save();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, []);

  return (
    <Dialog open onOpenChange={onClose}>
      <DialogContent
        aria-label="Settings"
        className="[&_code]:rounded-sm [&_code]:bg-hover [&_code]:px-1 [&_code]:font-mono"
      >
        <h3 className="m-0 mb-2">Auto-viewed patterns</h3>
        <p className="m-0 mb-2 text-muted">
          Matching files start collapsed and viewed. One glob per line: <code>*.lock</code> matches a file name,{' '}
          <code>**/generated/**</code> a path.
        </p>
        <TextArea
          className="min-h-40 w-full rounded-md border border-border bg-surface p-2 font-mono text-[0.75rem]"
          value={text}
          onValueChange={setText}
          spellCheck={false}
          autoFocus
        />
        <h3 className="m-0 mt-[14px] mb-2">Context lines</h3>
        <p className="m-0 mb-2 text-muted">Unchanged lines around each change.</p>
        <input
          type="number"
          min={0}
          max={10000}
          value={context}
          onChange={(e) => setContext(e.target.value)}
          className="w-[100px]"
        />
        <h3 className="m-0 mt-[14px] mb-2">Long lines</h3>
        <label className="flex cursor-pointer items-center gap-1.5">
          <input type="checkbox" checked={lineWrap} onChange={(e) => setLineWrap(e.target.checked)} />
          Wrap long lines
          <span className="text-muted">
            (toggle with <code>zw</code>)
          </span>
        </label>
        <h3 className="m-0 mt-[14px] mb-2">Git blame</h3>
        <p className="m-0 mb-2 text-muted">
          Who last changed a line (cycle with <code>gb</code>).
        </p>
        <div role="radiogroup" aria-label="Git blame" className="flex flex-col gap-1">
          {BLAME.map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="blame"
                value={value}
                checked={blame === value}
                onChange={() => setBlame(value)}
              />
              {label}
            </label>
          ))}
        </div>
        <h3 className="m-0 mt-[14px] mb-2">Text size</h3>
        <p className="m-0 mb-2 text-muted">
          UI scales the whole app, Code the diff on top of it. Kept in this browser.
        </p>
        <div className="flex items-center gap-4">
          <label className="flex items-center gap-1.5">
            UI
            <SizeSelect label="UI text size" value={sizes.text} onChange={(text) => setSizes({ ...sizes, text })} />
          </label>
          <label className="flex items-center gap-1.5">
            Code
            <SizeSelect label="Code text size" value={sizes.code} onChange={(code) => setSizes({ ...sizes, code })} />
          </label>
        </div>
        <h3 className="m-0 mt-[14px] mb-2">Reload behavior</h3>
        <p className="m-0 mb-2 text-muted">Reload when a compared ref moves.</p>
        <div role="radiogroup" aria-label="Reload behavior" className="flex flex-col gap-1">
          {FOLLOW_REFS.map(([value, label]) => (
            <label key={value} className="flex cursor-pointer items-center gap-1.5">
              <input
                type="radio"
                name="follow-refs"
                value={value}
                checked={followRefs === value}
                onChange={() => setFollowRefs(value)}
              />
              {label}
            </label>
          ))}
        </div>
        <h3 className="m-0 mt-[14px] mb-2">Language servers</h3>
        <p className="m-0 mb-2 text-muted">
          <code>diffle lsp</code> lists them; <code>lspCommands</code> in the config file (<code>diffle config</code>{' '}
          prints its path) overrides one.
        </p>
        {overrides.length > 0 && (
          <p className="m-0 mb-2 text-muted">
            Overrides:{' '}
            {overrides.map(([language, command], i) => (
              <span key={language}>
                {i > 0 && ', '}
                {language} <code>{command || '(off)'}</code>
              </span>
            ))}
          </p>
        )}
        <div className="mt-2.5 flex items-center gap-1.5">
          <span className="flex-1 text-[0.75rem] text-muted" title="Installed diffle version">
            diffle v{__DIFFLE_VERSION__}
          </span>
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" onClick={save} disabled={saving}>
            Save
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function SizeSelect({ label, value, onChange }: { label: string; value: Size; onChange: (size: Size) => void }) {
  return (
    <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value) as Size)}>
      {SIZES.map((size) => (
        <option key={size} value={size}>
          {size === 100 ? '100% (default)' : `${size}%`}
        </option>
      ))}
    </select>
  );
}
