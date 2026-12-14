import type { Preferences, UpdatePreferences } from '@app/shared';
import { cn } from 'cn';
import { useState, type ReactNode } from 'react';
import { Input } from '@/components/ui/input';

interface PreferencesFormProps {
  value: Preferences;
  /** Called with each change as it's made (the page saves it straight away). */
  onChange: (changes: UpdatePreferences) => void;
  pending?: boolean;
}

interface Choice<T> {
  value: T;
  label: string;
  hint?: string;
}

/** One preference: a question and its choices, as a row of toggle buttons. */
function ChoiceRow<T extends string | number | boolean>({
  title,
  groupLabel = title,
  description,
  choices,
  value,
  onSelect,
  pending,
}: {
  title: string;
  /** The choices' accessible name, when it must differ from the title. */
  groupLabel?: string;
  description: ReactNode;
  choices: readonly Choice<T>[];
  value: T;
  onSelect: (value: T) => void;
  pending: boolean;
}) {
  return (
    <div className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="max-w-md">
        <h3 className="font-medium">{title}</h3>
        <p className="mt-0.5 text-sm text-muted-foreground">{description}</p>
      </div>
      <div
        role="group"
        aria-label={groupLabel}
        className="inline-flex shrink-0 rounded-lg bg-muted p-1"
      >
        {choices.map((choice) => (
          <button
            key={String(choice.value)}
            type="button"
            aria-pressed={value === choice.value}
            disabled={pending}
            onClick={() => {
              if (value !== choice.value) onSelect(choice.value);
            }}
            title={choice.hint}
            className={cn(
              'rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap text-muted-foreground transition-colors hover:text-foreground disabled:opacity-60',
              value === choice.value && 'bg-card text-foreground shadow-sm',
            )}
          >
            {choice.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** The smallest monthly saving worth a change, typed in dollars; saved on blur or Enter. */
function MinSavingsRow({
  cents,
  onSave,
  pending,
}: {
  cents: number;
  onSave: (cents: number) => void;
  pending: boolean;
}) {
  const [text, setText] = useState((cents / 100).toFixed(2));
  const parsed = Number(text.trim().replace(/^\$/, ''));
  const valid = text.trim() !== '' && Number.isFinite(parsed) && parsed >= 0 && parsed <= 100;
  const save = () => {
    if (valid && Math.round(parsed * 100) !== cents) onSave(Math.round(parsed * 100));
  };
  return (
    <div className="flex flex-col gap-3 py-5 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-8">
      <div className="max-w-md">
        <h3 className="font-medium">
          <label htmlFor="min-savings">Smallest saving worth a change</label>
        </h3>
        <p id="min-savings-hint" className="mt-0.5 text-sm text-muted-foreground">
          The plan won't suggest a pause, resume or switch that saves less than this a month.
        </p>
        {valid ? null : (
          <p className="mt-1 text-sm text-destructive" role="alert">
            Enter an amount from $0 to $100.
          </p>
        )}
      </div>
      <div className="relative w-32 shrink-0">
        <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted-foreground">
          $
        </span>
        <Input
          id="min-savings"
          inputMode="decimal"
          aria-describedby="min-savings-hint"
          aria-invalid={valid ? undefined : true}
          className="pl-7 tabular-nums"
          value={text}
          disabled={pending}
          onChange={(event) => setText(event.target.value)}
          onBlur={save}
          onKeyDown={(event) => {
            if (event.key === 'Enter') event.currentTarget.blur();
          }}
        />
      </div>
    </div>
  );
}

/** What the household needs from its plans. Every choice changes the plan. */
export function PreferencesForm({ value, onChange, pending = false }: PreferencesFormProps) {
  return (
    <div className="divide-y">
      <ChoiceRow
        title="Ads"
        // Ad blockers hide elements labelled "Ads", which hid these choices entirely.
        groupLabel="Ad-supported plans"
        description="Ad-supported plans are often half the price."
        choices={[
          { value: true, label: 'Ads are fine' },
          { value: false, label: 'No ads' },
        ]}
        value={value.allowAds}
        onSelect={(allowAds) => onChange({ allowAds })}
        pending={pending}
      />
      <ChoiceRow
        title="Screens at once"
        description="How many people watch at the same time, on different devices."
        choices={[1, 2, 3, 4].map((n) => ({ value: n, label: n === 4 ? '4+' : String(n) }))}
        value={Math.min(value.minStreams, 4)}
        onSelect={(minStreams) => onChange({ minStreams })}
        pending={pending}
      />
      <ChoiceRow
        title="Picture quality"
        description="4K usually needs a service's top plan."
        choices={[
          { value: false, label: 'HD is fine' },
          { value: true, label: '4K' },
        ]}
        value={value.require4k}
        onSelect={(require4k) => onChange({ require4k })}
        pending={pending}
      />
      <ChoiceRow
        title="Downloads"
        description="Watching offline, on a plane or a commute."
        choices={[
          { value: false, label: 'Not needed' },
          { value: true, label: 'Needed' },
        ]}
        value={value.requireDownloads}
        onSelect={(requireDownloads) => onChange({ requireDownloads })}
        pending={pending}
      />
      <ChoiceRow
        title="New services"
        description="Suggest services and bundles you don't have when they're the cheapest way to watch your list."
        choices={[
          { value: true, label: 'Suggest them' },
          { value: false, label: 'Only ours' },
        ]}
        value={value.suggestNewServices}
        onSelect={(suggestNewServices) => onChange({ suggestNewServices })}
        pending={pending}
      />
      <MinSavingsRow
        // A new value from the server resets the field.
        key={value.minSavingsCents}
        cents={value.minSavingsCents}
        onSave={(minSavingsCents) => onChange({ minSavingsCents })}
        pending={pending}
      />
    </div>
  );
}
