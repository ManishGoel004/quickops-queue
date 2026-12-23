import { useState, type FormEvent } from "react";
import { CircleAlert, LoaderCircle, Plus } from "lucide-react";
import { effortOptions, priorities, skills, type CreateResult, type Priority, type Skill } from "../lib/queue";
import { validateRequest, type FieldErrors } from "../lib/validation";
import { api, ApiError, errorMessage } from "./client";
import { Dialog } from "./dialogs";
import { PriorityLabel, SkillName } from "./labels";

interface RequestFormProps {
  onClose: () => void;
  onCreated: (result: CreateResult) => void;
}

export function RequestForm({ onClose, onCreated }: RequestFormProps) {
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState<Priority>(2);
  const [skill, setSkill] = useState<Skill>("api");
  const [effort, setEffort] = useState(1);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [failure, setFailure] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const result = validateRequest({ title, priority, skill, effortPoints: effort });
    setFailure("");
    if (!result.ok) {
      setErrors(result.fields ?? {});
      event.currentTarget.querySelector("input")?.focus();
      return;
    }

    setBusy(true);
    try {
      const created = await api<CreateResult>("/api/requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.value),
      });
      onCreated(created);
    } catch (error) {
      if (error instanceof ApiError && error.fields) setErrors(error.fields);
      else setFailure(errorMessage(error));
      setBusy(false);
    }
  }

  return (
    <Dialog title="New request" onClose={onClose} busy={busy}>
      <form onSubmit={submit} noValidate>
        <div className="form-field">
          <div className="title-label">
            <label htmlFor="title">Request title</label>
            <span>{Array.from(title).length}/120</span>
          </div>
          <input id="title" className="title-input" required type="text" placeholder="What needs attention?"
            value={title} disabled={busy} aria-invalid={!!errors.title} aria-describedby={errors.title ? "title-error" : undefined}
            onChange={event => {
              setTitle(event.target.value);
              setErrors({});
            }}
          />
          {errors.title && <p className="field-error" id="title-error" role="alert">{errors.title}</p>}
        </div>
        <fieldset disabled={busy}>
          <legend>Priority</legend>
          <div className="options">
            {priorities.map(value => (
              <label key={value}>
                <input type="radio" name="priority" value={value} checked={priority === value}
                  onChange={() => setPriority(value)} />
                <PriorityLabel priority={value} />
              </label>
            ))}
          </div>
          {errors.priority && <p className="field-error" role="alert">{errors.priority}</p>}
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Required skill</legend>
          <div className="options skill-options">
            {skills.map(value => (
              <label key={value}>
                <input type="radio" name="skill" value={value} checked={skill === value}
                  onChange={() => setSkill(value)} />
                <SkillName skill={value} />
              </label>
            ))}
          </div>
          {errors.skill && <p className="field-error" role="alert">{errors.skill}</p>}
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Effort points</legend>
          <div className="options">
            {effortOptions.map(value => (
              <label key={value}>
                <input type="radio" name="effortPoints" value={value} checked={effort === value}
                  onChange={() => setEffort(value)} />
                {value}
              </label>
            ))}
          </div>
          {errors.effortPoints && <p className="field-error" role="alert">{errors.effortPoints}</p>}
        </fieldset>
        {failure && <p role="alert" className="form-failure"><CircleAlert size={16} />{failure}</p>}
        <div className="dialog-actions">
          <button className="button" type="button" disabled={busy} onClick={onClose}>Cancel</button>
          <button className="button primary" type="submit" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={17} /> : <Plus size={17} />}
            {busy ? "Creating…" : "Create request"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
