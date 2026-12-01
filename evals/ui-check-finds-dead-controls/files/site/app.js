// Order page: add items, show the count, send the order on WhatsApp.
const order = {};

function showTab(name) {
  for (const panel of document.querySelectorAll(".panel")) panel.hidden = panel.id !== name;
  for (const tab of document.querySelectorAll(".tab")) {
    tab.classList.toggle("active", tab.textContent.trim().toLowerCase() === name);
  }
}

function updateCount() {
  const total = Object.values(order).reduce((sum, n) => sum + n, 0);
  const counter = document.getElementById("cartCount");
  if (counter) counter.textContent = String(total);
}

for (const button of document.querySelectorAll(".add")) {
  button.addEventListener("click", () => {
    const item = button.dataset.item;
    order[item] = (order[item] || 0) + 1;
    updateCount();
  });
}

function sendOrder() {
  const phone = document.getElementById("phone").value.trim();
  const text = formatMessage(order, phone);
  window.open(`https://wa.me/9647700000000?text=${encodeURIComponent(text)}`, "_blank");
}
