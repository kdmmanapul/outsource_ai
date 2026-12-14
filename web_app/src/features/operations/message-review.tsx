import type { Message } from "@outreach/database";
import { CommandForm } from "./command-form";
export function MessageReview({
  org,
  message: m,
}: {
  org: string;
  message: Message;
}) {
  if (!["draft", "approved"].includes(m.status)) return null;
  return (
    <details>
      <summary>Edit or cancel message</summary>
      <p>
        Editing revokes approval. The changed message must be reviewed again.
      </p>
      <CommandForm org={org} operation="edit_message" label="Save edited draft">
        <input type="hidden" name="messageId" value={m.id} />
        <label>
          Subject
          <input
            name="subject"
            defaultValue={m.subject}
            maxLength={200}
            required
          />
        </label>
        <label>
          Message
          <textarea
            name="body"
            defaultValue={m.body}
            minLength={20}
            maxLength={4000}
            required
          />
        </label>
        <label>
          Rationale
          <input name="rationale" defaultValue={m.rationale} maxLength={2000} />
        </label>
      </CommandForm>
      <CommandForm org={org} operation="cancel_message" label="Cancel message">
        <input type="hidden" name="messageId" value={m.id} />
      </CommandForm>
    </details>
  );
}
