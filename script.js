// Change this to whatever password she'll find in the scavenger hunt
const SECRET_PASSWORD = "krabby";

const form = document.getElementById("unlock-form");
const input = document.getElementById("password-input");
const errorMsg = document.getElementById("error-msg");
const gateCard = document.getElementById("gate-card");
const voucherCard = document.getElementById("voucher-card");

form.addEventListener("submit", (e) => {
  e.preventDefault();

  const guess = input.value.trim().toLowerCase();

  if (guess === SECRET_PASSWORD.toLowerCase()) {
    errorMsg.textContent = "";
    gateCard.classList.add("hidden");
    voucherCard.classList.remove("hidden");
    voucherCard.classList.add("fade-in");
  } else {
    errorMsg.textContent = "Not quite! Double-check your clue and try again.";
    gateCard.classList.remove("shake");
    // Trigger reflow to restart shake animation on repeated wrong guesses
    void gateCard.offsetWidth;
    gateCard.classList.add("shake");
    input.select();
  }
});
