const API = "/api";
const doctorList = document.getElementById("doctorList");
const form = document.getElementById("bookingForm");
const doctorInput = document.getElementById("doctorId");
const dateInput = document.getElementById("date");
const timeInput = document.getElementById("time");
const message = document.getElementById("formMessage");
let doctors = [];
let selectedDoctor = null;

dateInput.min = new Date().toISOString().slice(0, 10);

async function request(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.message || "Something went wrong.");
  return data;
}

async function loadDoctors() {
  try {
    doctors = await request(`${API}/doctors`);
    doctorList.innerHTML = doctors.map(doctor => `
      <div class="doctor-option" data-id="${doctor.id}" tabindex="0" role="button" aria-label="Select ${doctor.name}">
        <div class="doctor-avatar ${doctor.color}">${doctor.initials}</div>
        <div class="doctor-info"><b>${doctor.name}</b><small>${doctor.specialty} · ${doctor.experience}</small><em>₹${doctor.fee} / visit</em></div>
        <span class="doctor-check">✓</span>
      </div>`).join("");
    doctorList.querySelectorAll(".doctor-option").forEach(card => {
      card.addEventListener("click", () => selectDoctor(card.dataset.id));
      card.addEventListener("keydown", event => {
        if (event.key === "Enter" || event.key === " ") selectDoctor(card.dataset.id);
      });
    });
  } catch (error) {
    doctorList.innerHTML = `<div class="loading">Could not load doctors. Please refresh the page.</div>`;
  }
}

function selectDoctor(id) {
  selectedDoctor = doctors.find(doctor => doctor.id === id);
  if (!selectedDoctor) return;
  doctorInput.value = id;
  doctorList.querySelectorAll(".doctor-option").forEach(card => card.classList.toggle("selected", card.dataset.id === id));
  document.getElementById("summaryDoctor").textContent = selectedDoctor.name;
  document.getElementById("summaryFee").textContent = `₹${selectedDoctor.fee}`;
}

function updateSummary() {
  const date = dateInput.value;
  document.getElementById("summaryDate").textContent = date ? new Date(`${date}T00:00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "Not selected";
  document.getElementById("summaryTime").textContent = timeInput.value || "Not selected";
}
dateInput.addEventListener("change", updateSummary);
timeInput.addEventListener("change", updateSummary);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

async function loadAppointments() {
  const tbody = document.getElementById("appointmentRows");
  try {
    const appointments = await request(`${API}/appointments`);
    document.getElementById("appointmentCount").textContent = `${appointments.length} booking${appointments.length === 1 ? "" : "s"}`;
    if (!appointments.length) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-state">No appointments yet. Your bookings will appear here.</td></tr>';
      return;
    }
    tbody.innerHTML = appointments.map(a => `
      <tr>
        <td class="patient-cell"><b>${escapeHtml(a.patientName)}</b><small>${escapeHtml(a.phone)}</small></td>
        <td>${escapeHtml(a.doctorName)}<br><small>${escapeHtml(a.specialty)}</small></td>
        <td>${escapeHtml(new Date(`${a.date}T00:00:00`).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }))}<br><small>${escapeHtml(a.time)}</small></td>
        <td>₹${Number(a.fee).toLocaleString("en-IN")}</td>
        <td><span class="status ${a.status.toLowerCase()}">${escapeHtml(a.status)}</span></td>
        <td>${a.status === "Confirmed" ? `<select class="action-select" data-id="${escapeHtml(a.id)}" aria-label="Update appointment status"><option value="">Update</option><option value="Completed">Completed</option><option value="Cancelled">Cancel</option></select>` : "—"}</td>
      </tr>`).join("");
    tbody.querySelectorAll(".action-select").forEach(select => {
      select.addEventListener("change", async () => {
        if (!select.value) return;
        try {
          await request(`${API}/appointments/${encodeURIComponent(select.dataset.id)}/status`, {
            method: "PATCH", body: JSON.stringify({ status: select.value })
          });
          showToast("Appointment status updated.");
          loadAppointments();
        } catch (error) { showToast(error.message); }
      });
    });
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6" class="empty-state">${escapeHtml(error.message)}</td></tr>`;
  }
}

function showToast(text) {
  const toast = document.getElementById("toast");
  toast.textContent = text;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 3000);
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  message.textContent = "";
  message.className = "form-message";
  const payload = Object.fromEntries(new FormData(form).entries());
  if (!payload.doctorId) {
    message.textContent = "Please select a doctor before booking.";
    message.classList.add("error");
    return;
  }
  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Booking your appointment…";
  try {
    const result = await request(`${API}/appointments`, { method: "POST", body: JSON.stringify(payload) });
    message.textContent = `✓ ${result.message} Your booking ID is ${result.appointment.id}.`;
    message.classList.add("success");
    showToast("Appointment confirmed successfully!");
    form.reset();
    selectedDoctor = null;
    doctorInput.value = "";
    doctorList.querySelectorAll(".doctor-option").forEach(card => card.classList.remove("selected"));
    document.getElementById("summaryDoctor").textContent = "Not selected";
    document.getElementById("summaryFee").textContent = "₹ —";
    updateSummary();
    await loadAppointments();
    document.getElementById("appointments").scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    message.textContent = error.message;
    message.classList.add("error");
  } finally {
    button.disabled = false;
    button.innerHTML = 'Confirm appointment <span>→</span>';
  }
});

document.getElementById("refreshBtn").addEventListener("click", loadAppointments);
loadDoctors();
loadAppointments();