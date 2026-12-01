document.addEventListener("DOMContentLoaded", () => {
  const toggle = document.getElementById("toggleScroll");
  const statusText = document.getElementById("statusText");

  function updateUI(isEnabled) {
    toggle.checked = isEnabled;
    statusText.textContent = isEnabled ? "Activado" : "Desactivado";
    statusText.className = isEnabled ? "" : "off";
  }

  // Cargar estado guardado (por defecto true)
  chrome.storage.local.get({ autoScrollEnabled: true }, (data) => {
    updateUI(data.autoScrollEnabled);
  });

  // Guardar cambio al hacer clic
  toggle.addEventListener("change", () => {
    const isEnabled = toggle.checked;
    chrome.storage.local.set({ autoScrollEnabled: isEnabled }, () => {
      updateUI(isEnabled);
    });
  });
});