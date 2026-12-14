import type { Contact, Message, SequenceEnrollment } from "@outreach/database";
import { SequenceForm } from "./sequence-form";
const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
export function SequenceCreate({
  org,
  contact,
  messages,
  enrollments,
}: {
  org: string;
  contact: Contact;
  messages: Message[];
  enrollments: SequenceEnrollment[];
}) {
  const approved = messages.filter(
    (m) =>
      m.contact_id === contact.id &&
      m.campaign_id === contact.campaign_id &&
      m.status === "approved",
  );
  const open = enrollments.find(
    (e) =>
      e.contact_id === contact.id && ["active", "paused"].includes(e.status),
  );
  if (open)
    return (
      <p>
        This contact has an {open.status} dry-run sequence. Open Sequences to
        inspect or stop it.
      </p>
    );
  if (contact.suppressed || contact.replied_at || !approved.length)
    return (
      <p>
        Approve at least one message for an eligible contact before scheduling a
        dry run.
      </p>
    );
  return (
    <details>
      <summary>Schedule a dry-run sequence</summary>
      <p>
        Each step requires a separate approved message. Delays are calendar days
        from the start in the recipient timezone. These jobs simulate scheduling
        only and never send email. The campaign must be active and the global
        stop must be off.
      </p>
      <SequenceForm org={org} operation="create" label="Schedule dry run">
        <input type="hidden" name="contactId" value={contact.id} />
        <label>
          Start (your local time)
          <input name="startAt" type="datetime-local" required />
        </label>
        <label>
          Recipient IANA timezone
          <input
            name="timezone"
            defaultValue="Asia/Manila"
            placeholder="e.g. America/New_York"
            required
            maxLength={100}
          />
        </label>
        <div className="grid-two">
          <label>
            Window opens (hour 0–23)
            <input
              name="windowStart"
              type="number"
              min="0"
              max="23"
              defaultValue="9"
              required
            />
          </label>
          <label>
            Window closes (hour 1–24)
            <input
              name="windowEnd"
              type="number"
              min="1"
              max="24"
              defaultValue="17"
              required
            />
          </label>
        </div>
        <fieldset>
          <legend>Recipient weekdays</legend>
          <div className="weekday-options">
            {weekdayLabels.map((day, i) => (
              <label key={day} className="check">
                <input
                  type="checkbox"
                  name="weekdays"
                  value={i + 1}
                  defaultChecked={i < 5}
                />
                {day}
              </label>
            ))}
          </div>
        </fieldset>
        {[0, 3, 7, 14].map((delay, i) => (
          <fieldset key={i}>
            <legend>
              {i === 0 ? "Initial message" : `Follow-up ${i} (optional)`}
            </legend>
            <label>
              Approved message
              <select name={`message${i}`} required={i === 0} defaultValue="">
                <option value="">
                  {i === 0 ? "Choose initial message" : "Skip this step"}
                </option>
                {approved.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.subject}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Days after sequence start
              <input
                name={`delay${i}`}
                type="number"
                min={i === 0 ? 0 : 1}
                max={i === 0 ? 0 : 90}
                defaultValue={delay}
                required
              />
            </label>
          </fieldset>
        ))}
        <label className="check">
          <input type="checkbox" required />I understand this is a simulation
          and have reviewed all messages
        </label>
      </SequenceForm>
    </details>
  );
}
