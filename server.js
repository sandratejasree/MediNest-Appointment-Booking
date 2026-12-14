const http = require("http");
const fs = require("fs");
const path = require("path");
const { URL } = require("url");

const PORT = 3001;
const DATA_FILE = path.join(__dirname, "data", "appointments.json");
const PUBLIC_DIR = path.join(__dirname, "public");

const doctors = [
  { id: "D001", name: "Dr. Ananya Rao", specialty: "Cardiologist", experience: "12 years", fee: 700, initials: "AR", color: "lavender" },
  { id: "D002", name: "Dr. Rahul Mehta", specialty: "Dermatologist", experience: "9 years", fee: 550, initials: "RM", color: "mint" },
  { id: "D003", name: "Dr. Priya Sharma", specialty: "Neurologist", experience: "15 years", fee: 900, initials: "PS", color: "peach" },
  { id: "D004", name: "Dr. Kiran Kumar", specialty: "General Physician", experience: "8 years", fee: 400, initials: "KK", color: "blue" }
];

function readAppointments() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return [];
  }
}

function send(res, status, payload, type = "application/json") {
  res.writeHead(status, { "Content-Type": type, "Access-Control-Allow-Origin": "*" });
  res.end(type === "application/json" ? JSON.stringify(payload) : payload);
}

function serveStatic(req, res, pathname) {
  let requested = pathname === "/" ? "index.html" : decodeURIComponent(pathname.slice(1));
  const filePath = path.resolve(PUBLIC_DIR, requested);
  if (!filePath.startsWith(path.resolve(PUBLIC_DIR))) return send(res, 403, { message: "Forbidden" });
  fs.readFile(filePath, (err, content) => {
    if (err) return send(res, 404, { message: "File not found" });
    const ext = path.extname(filePath).toLowerCase();
    const types = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json" };
    send(res, 200, content, types[ext] || "application/octet-stream");
  });
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", chunk => body += chunk);
    req.on("end", () => {
      try { resolve(JSON.parse(body || "{}")); }
      catch { reject(new Error("Invalid JSON body")); }
    });
    req.on("error", reject);
  });
}

const server = http.createServer(async (req, res) => {
  const parsed = new URL(req.url, `http://${req.headers.host || "localhost"}`);
  const pathname = parsed.pathname;

  if (req.method === "OPTIONS") {
    res.writeHead(204, { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH,OPTIONS", "Access-Control-Allow-Headers": "Content-Type" });
    return res.end();
  }

  if (pathname === "/api/doctors" && req.method === "GET") {
    return send(res, 200, doctors);
  }

  if (pathname === "/api/appointments" && req.method === "GET") {
    const appointments = readAppointments().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return send(res, 200, appointments);
  }

  if (pathname === "/api/appointments" && req.method === "POST") {
    try {
      const body = await readBody(req);
      const { patientName, email, phone, doctorId, date, time, reason } = body;
      if (!patientName || !email || !phone || !doctorId || !date || !time) {
        return send(res, 400, { message: "Please fill in all required fields." });
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return send(res, 400, { message: "Please enter a valid email address." });
      }
      if (!/^[0-9]{10}$/.test(phone)) {
        return send(res, 400, { message: "Phone number must contain exactly 10 digits." });
      }
      const selectedDoctor = doctors.find(d => d.id === doctorId);
      if (!selectedDoctor) return send(res, 400, { message: "Please select a valid doctor." });
      if (date < new Date().toISOString().slice(0, 10)) {
        return send(res, 400, { message: "Appointment date cannot be in the past." });
      }

      const appointments = readAppointments();
      const conflict = appointments.some(a => a.doctorId === doctorId && a.date === date && a.time === time && a.status !== "Cancelled");
      if (conflict) return send(res, 409, { message: "This doctor’s time slot is already booked. Please choose another slot." });

      const appointment = {
        id: "APT" + Date.now().toString().slice(-8),
        patientName: patientName.trim(),
        email: email.trim(),
        phone,
        doctorId,
        doctorName: selectedDoctor.name,
        specialty: selectedDoctor.specialty,
        fee: selectedDoctor.fee,
        date,
        time,
        reason: (reason || "").trim(),
        status: "Confirmed",
        createdAt: new Date().toISOString()
      };
      appointments.push(appointment);
      fs.writeFileSync(DATA_FILE, JSON.stringify(appointments, null, 2));
      return send(res, 201, { message: "Appointment booked successfully.", appointment });
    } catch (error) {
      return send(res, 400, { message: error.message || "Unable to process request." });
    }
  }

  const statusMatch = pathname.match(/^\/api\/appointments\/([^/]+)\/status$/);
  if (statusMatch && req.method === "PATCH") {
    const appointments = readAppointments();
    const appointment = appointments.find(a => a.id === statusMatch[1]);
    if (!appointment) return send(res, 404, { message: "Appointment not found." });
    try {
      const body = await readBody(req);
      if (!["Confirmed", "Completed", "Cancelled"].includes(body.status)) {
        return send(res, 400, { message: "Invalid appointment status." });
      }
      appointment.status = body.status;
      fs.writeFileSync(DATA_FILE, JSON.stringify(appointments, null, 2));
      return send(res, 200, { message: "Appointment status updated.", appointment });
    } catch (error) {
      return send(res, 400, { message: error.message });
    }
  }

  if (pathname.startsWith("/api/")) return send(res, 404, { message: "API endpoint not found." });
  return serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`Doctor Appointment Booking server running at http://localhost:${PORT}`);
});