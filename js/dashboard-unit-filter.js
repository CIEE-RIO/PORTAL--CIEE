export function createDashboardFilter(filter, onChange) {
  const summary = filter.querySelector("summary");
  const summaryText = summary.querySelector("span");
  const options = filter.querySelector(".filter-options");
  const allLabel = summaryText.textContent;

  function selectedLabels() {
    return Array.from(options.querySelectorAll("input:checked"), input => input.parentElement.textContent);
  }

  function selected() {
    return new Set(Array.from(options.querySelectorAll("input:checked"), input => input.value));
  }

  function updateSummary() {
    const labels = selectedLabels();
    summaryText.textContent = labels.length > 1
      ? labels.length + " " + filter.dataset.countLabel
      : labels[0] || allLabel;
    summary.title = labels.join(", ");
  }

  function setOptions(values, format = String) {
    const previous = selected();
    const entries = values.map(value => {
      const label = document.createElement("label");
      label.className = "multi-filter-option";
      const input = document.createElement("input");
      input.type = "checkbox";
      input.value = String(value);
      input.checked = previous.has(input.value);
      label.append(input, format(value));
      return label;
    });
    if (!entries.length) {
      const empty = document.createElement("p");
      empty.className = "multi-filter-empty mb-0";
      empty.textContent = "Nenhuma opção disponível.";
      entries.push(empty);
    }
    options.replaceChildren(...entries);
    updateSummary();
  }

  function clear() {
    const restoreFocus = filter.contains(document.activeElement);
    options.querySelectorAll("input:checked").forEach(input => input.checked = false);
    filter.open = false;
    updateSummary();
    if (restoreFocus) summary.focus();
  }

  options.addEventListener("change", () => {
    updateSummary();
    onChange();
  });
  filter.querySelector(".filter-reset").addEventListener("click", () => {
    clear();
    onChange();
  });
  document.addEventListener("click", event => {
    if (filter.open && !filter.contains(event.target)) filter.open = false;
  });
  filter.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !filter.open) return;
    event.preventDefault();
    filter.open = false;
    summary.focus();
  });

  return { selected, selectedLabels, setOptions, clear };
}
