import { useState } from "react";
import type { FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import CustomText from "../components/customText";
import PageLayout from "../layouts/PageLayout";

export default function InputPage() {
  const [values, setValues] = useState(["", "", ""]);
  const [invalidFields, setInvalidFields] = useState<boolean[]>([]);
  const navigate = useNavigate();
  const hasErrors = invalidFields.some(Boolean);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const invalid = values.map((value) => value.length <= 5);
    if (invalid.filter(Boolean).length > 1) {
      setInvalidFields(invalid);
      return;
    }

    setInvalidFields([]);
    navigate("..", { relative: "path" });
  }

  return (
    <PageLayout>
      <Link to="/">Back to reports</Link>
      <h1>InputPage</h1>
      <form
        onSubmit={handleSubmit}
        aria-describedby="input-help"
      >
        <p id="input-help">
          Enter more than 5 characters in at least two fields, then select Submit.
        </p>
        {hasErrors && (
          <p id="input-error" role="alert">
            At least two fields must contain more than 5 characters. Please
            update the highlighted fields and submit again.
          </p>
        )}
        {values.map((value, index) => (
          <CustomText
            key={index}
            aria-invalid={invalidFields[index] || undefined}
            aria-describedby={invalidFields[index] ? "input-error" : undefined}
            field={{
              id: `input-${index + 1}`,
              label: `Field ${index + 1}`,
              dataType: "string",
              value,
            }}
            onChange={(nextValue) =>
              setValues((current) =>
                current.map((item, position) =>
                  position === index ? nextValue : item,
                ),
              )
            }
          />
        ))}
        <button type="submit">
          Submit
        </button>
      </form>
    </PageLayout>
  );
}
