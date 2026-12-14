"use client";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { previewCsv } from "@outreach/core";
import { CommandForm } from "./command-form";
const schema = z.object({ csv: z.string().min(1).max(1_000_000) });
export function ImportPanel({ org }: { org: string }) {
  const [preview, setPreview] = useState<ReturnType<typeof previewCsv> | null>(
    null,
  );
  const [error, setError] = useState("");
  const {
    register,
    handleSubmit,
    getValues,
    formState: { errors },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { csv: "" } });
  return (
    <section className="panel">
      <h2>Import prospects</h2>
      <p>
        Required headers: <code>name,email,company,domain</code>. Optional:{" "}
        <code>role,country</code>. Maximum 500 rows / 1 MB. Existing email
        addresses are skipped.
      </p>
      <form
        className="stack"
        onSubmit={handleSubmit((values) => {
          try {
            setPreview(previewCsv(values.csv));
            setError("");
          } catch {
            setError("Invalid CSV. Check headers, quoting and size.");
            setPreview(null);
          }
        })}
      >
        <label>
          CSV content
          <textarea
            {...register("csv", { onChange: () => setPreview(null) })}
            rows={7}
            placeholder={"name,email,company,domain\n"}
          />
        </label>
        <p role="alert">{errors.csv?.message ?? error}</p>
        <button>Preview import</button>
      </form>
      {preview && (
        <div className="notice">
          <p>
            {preview.rows.length} valid contacts · {preview.duplicates}{" "}
            duplicate rows · {preview.errors.length} errors
          </p>
          {preview.errors.map((e) => (
            <p key={e} className="error">
              {e}
            </p>
          ))}
          {preview.rows.slice(0, 5).map((r) => (
            <p key={r.email}>
              {r.name} · {r.email} · {r.domain}
            </p>
          ))}
          {preview.rows.length > 0 && !preview.errors.length && (
            <CommandForm org={org} operation="import" label="Confirm import">
              <input type="hidden" name="csv" value={getValues("csv")} />
            </CommandForm>
          )}
        </div>
      )}
    </section>
  );
}
