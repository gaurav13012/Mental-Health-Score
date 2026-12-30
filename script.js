const API_URL = "http://127.0.0.1:8000/predict";
const TEXT_FIELDS = ["Gender", "Country", "Academic_Level", "Most_Used_Platform", "Purpose_Of_Use", "Stress_Level"];

const form = document.getElementById("form");
const button = document.getElementById("submit");
const result = document.getElementById("result");

function show(view) {
  result.querySelectorAll("[data-view]").forEach(el => el.hidden = el.dataset.view !== view);
  if (view !== "empty") result.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function showError(message) {
  document.getElementById("error").textContent = message;
  show("error");
}

function setFieldError(field, message) {
  field.parentElement.querySelector(".hint")?.remove();
  field.setAttribute("aria-invalid", Boolean(message));
  if (!message) return;
  const hint = document.createElement("span");
  hint.className = "hint";
  hint.textContent = message;
  field.parentElement.append(hint);
}

function validate() {
  const invalid = [...form.querySelectorAll("input, select")].filter(field => {
    const blank = !field.value.trim();
    const message = blank ? "This field is required." : field.validationMessage;
    setFieldError(field, message);
    return message;
  });
  invalid[0]?.focus();
  return invalid.length === 0;
}

// Clear a field's error and any old result once the answers change
form.addEventListener("input", event => {
  setFieldError(event.target, "");
  show("empty");
});

form.addEventListener("submit", async event => {
  event.preventDefault();
  if (!validate()) return showError("Check the highlighted fields.");

  const data = {};
  for (const [name, value] of new FormData(form)) {
    data[name] = name === "Country" ? value.trim()
      : TEXT_FIELDS.includes(name) ? value : Number(value);
  }

  // Lock the form so the answers can't change mid-request
  const fieldsets = form.querySelectorAll("fieldset");
  fieldsets.forEach(f => f.disabled = true);
  button.disabled = true;
  show("loading");

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(15000)
    });
    const body = await response.json().catch(() => null);

    if (response.status === 422 && Array.isArray(body?.detail)) {
      const lines = body.detail.map(e => {
        const name = e.loc.at(-1);
        const field = form.elements[name];
        if (field) setFieldError(field, e.msg);
        return `${name}: ${e.msg}`;
      });
      return showError(lines.join("\n"));
    }
    if (!response.ok) return showError(`The server returned error ${response.status}. Check the Uvicorn terminal.`);

    // The key's spelling matches the backend's response model
    const score = body?.predicted_mental_healtgh_score;
    if (typeof score !== "number") return showError("The server’s reply had no score in it.");
    document.getElementById("score").textContent = score.toFixed(2);
    show("success");
  } catch (error) {
    showError(error.name === "TimeoutError"
      ? "The server took too long to reply. Try again."
      : "Couldn’t get a reply from the API. Check that Uvicorn is running on port 8000, and look for errors in its terminal.");
  } finally {
    fieldsets.forEach(f => f.disabled = false);
    button.disabled = false;
  }
});
