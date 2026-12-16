const express = require("express");
const path = require("path");
const cookieParser = require("cookie-parser");
const { db, usePostgres } = require("./database");
const {
    getSessionCookieOptions,
    isProtectedRuntime,
    requireAdmin,
    requireSameOrigin,
    sessionCookieName,
    signInWithPassword
} = require("./auth");

const app = express();
const genderOptions = new Set(["Female", "Male", "Other", "Prefer not to say"]);
const departmentOptions = new Set([
    "General Medicine",
    "Eye Care",
    "Skin / Dermatology",
    "Dental Care",
    "Pediatrics",
    "Orthopedics",
    "Women's Health",
    "ENT",
    "Cardiology",
    "General Surgery",
    "Ayurveda",
    "Other / Not Listed"
]);
const legacyHospitalKey = "legacy";
const indiaTimeZone = "Asia/Kolkata";
const weekdayNames = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const localFrontendOrigins = new Set([
    "http://localhost:5500",
    "http://127.0.0.1:5500"
]);
const validWeekdays = new Set(weekdayNames.map((_, day) => day));
const generalHospitalDepartments = [
    "General Medicine",
    "Eye Care",
    "Skin / Dermatology",
    "Dental Care",
    "Pediatrics",
    "Orthopedics",
    "Women's Health",
    "ENT",
    "Cardiology",
    "General Surgery",
    "Other / Not Listed"
];
const queueHospitals = [
    { key: "taluk-government-hospital", name: "Taluk Government Hospital, Sullia", category: "General Hospitals", departments: generalHospitalDepartments },
    { key: "kvg-medical-college", name: "K.V.G. Medical College & Hospital", category: "General Hospitals", departments: generalHospitalDepartments },
    { key: "jyothi-hospital", name: "Jyothi Hospital, Sullia", category: "General Hospitals", departments: generalHospitalDepartments },
    { key: "svm-hospital", name: "S.V.M. Hospital", category: "General Hospitals", departments: generalHospitalDepartments },
    { key: "kvg-dental-college", name: "KVG Dental College & Hospital", category: "Dental Clinics", departments: ["Dental Care", "Other / Not Listed"] },
    { key: "kvg-implant-centre", name: "KVG Implant Centre", category: "Dental Clinics", departments: ["Dental Care", "Other / Not Listed"] },
    { key: "soonthodu-dental-care", name: "Soonthodu Dental Care", category: "Dental Clinics", departments: ["Dental Care", "Other / Not Listed"] },
    { key: "shilpas-dental-care", name: "Shilpa’s Dental Care", category: "Dental Clinics", departments: ["Dental Care", "Other / Not Listed"] },
    { key: "siri-dental-clinic", name: "Siri Dental Clinic", category: "Dental Clinics", departments: ["Dental Care", "Other / Not Listed"] },
    { key: "prasad-netralaya", name: "Prasad Netralaya – Sullia", category: "Eye Clinics", departments: ["Eye Care", "Other / Not Listed"] },
    { key: "maithri-pediatric-clinic", name: "Maithri Pediatric Clinic", category: "Pediatric/Children's Clinics", departments: ["Pediatrics", "Other / Not Listed"] },
    { key: "kvg-ayurveda-hospital", name: "KVG Ayurveda Medical College & Hospital", category: "Other Clinics", departments: ["Ayurveda", "General Medicine", "Other / Not Listed"] },
    { key: "shree-clinic", name: "Shree Clinic", category: "Other Clinics", departments: ["General Medicine", "Skin / Dermatology", "Other / Not Listed"] },
    { key: "krishna-clinic", name: "Krishna Clinic", category: "Other Clinics", departments: ["General Medicine", "Skin / Dermatology", "Other / Not Listed"] }
];
const hospitalKeys = new Set(queueHospitals.map((hospital) => hospital.key));
let databaseQueue = Promise.resolve();

app.use(express.json({ limit: "16kb" }));
app.use(cookieParser());
app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});
app.use("/api", (req, res, next) => {
    const origin = req.get("origin");
    if (isProtectedRuntime() || !localFrontendOrigins.has(origin)) {
        return next();
    }

    res.set("Access-Control-Allow-Origin", origin);
    res.vary("Origin");
    res.set("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.set("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") {
        return res.sendStatus(204);
    }
    return next();
});
app.use(requireSameOrigin);

function dbGet(sql, parameters = []) {
    return new Promise((resolve, reject) => {
        db.get(sql, parameters, (error, row) => {
            if (error) {
                reject(error);
            } else {
                resolve(row);
            }
        });
    });
}

function dbAll(sql, parameters = []) {
    return new Promise((resolve, reject) => {
        db.all(sql, parameters, (error, rows) => {
            if (error) {
                reject(error);
            } else {
                resolve(rows);
            }
        });
    });
}

function dbRun(sql, parameters = []) {
    return new Promise((resolve, reject) => {
        db.run(sql, parameters, function (error) {
            if (error) {
                reject(error);
            } else {
                resolve({ lastID: this.lastID, changes: this.changes });
            }
        });
    });
}

function withDatabaseLock(operation) {
    const result = databaseQueue.then(operation);
    databaseQueue = result.catch(() => undefined);
    return result;
}

async function withTransaction(operation) {
    await dbRun("BEGIN IMMEDIATE TRANSACTION");
    try {
        const result = await operation();
        await dbRun("COMMIT");
        return result;
    } catch (error) {
        try {
            await dbRun("ROLLBACK");
        } catch (rollbackError) {
            console.error("Database transaction rollback failed:", rollbackError.message);
        }
        throw error;
    }
}

function requestError(status, message) {
    const error = new Error(message);
    error.status = status;
    return error;
}

function getHospitalKey(value, fallback = legacyHospitalKey) {
    const key = value === undefined || value === null || value === "" ? fallback : value;
    if (key !== legacyHospitalKey && !hospitalKeys.has(key)) {
        throw requestError(400, "Choose a valid hospital queue.");
    }
    return key;
}

function handleDatabaseOperation(res, operation, fallbackMessage) {
    return withDatabaseLock(operation).catch((error) => {
        if (error.status) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error(`${fallbackMessage}:`, error.message);
        if (!res.headersSent) {
            res.status(500).json({ success: false, message: fallbackMessage });
        }
    });
}

function tokenNumberSql(column) {
    return `CAST(REPLACE(REPLACE(${column}, 'T-', ''), 'T', '') AS INTEGER)`;
}

function parseWorkingDays(value) {
    if (Array.isArray(value)) {
        return value.filter((day) => Number.isInteger(day) && validWeekdays.has(day));
    }
    if (typeof value !== "string" || !value) {
        return [];
    }
    try {
        const days = JSON.parse(value);
        return Array.isArray(days)
            ? [...new Set(days.filter((day) => Number.isInteger(day) && validWeekdays.has(day)))].sort()
            : [];
    } catch (error) {
        console.error("Stored working-days value is invalid:", error.message);
        return [];
    }
}

function getIndiaDateParts(date, dayOffset = 0) {
    const formatted = new Intl.DateTimeFormat("en-US", {
        timeZone: indiaTimeZone,
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
    }).formatToParts(date);
    const value = (type) => Number(formatted.find((part) => part.type === type).value);
    const shifted = new Date(Date.UTC(value("year"), value("month") - 1, value("day") + dayOffset));
    return {
        year: shifted.getUTCFullYear(),
        month: shifted.getUTCMonth() + 1,
        day: shifted.getUTCDate(),
        weekday: shifted.getUTCDay()
    };
}

function getIndiaMinutes(date) {
    const parts = new Intl.DateTimeFormat("en-GB", {
        timeZone: indiaTimeZone,
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23"
    }).formatToParts(date);
    const hour = Number(parts.find((part) => part.type === "hour").value);
    const minute = Number(parts.find((part) => part.type === "minute").value);
    return hour * 60 + minute;
}

function timeToMinutes(value) {
    if (typeof value !== "string" || !/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) {
        return null;
    }
    const [hour, minute] = value.split(":").map(Number);
    return hour * 60 + minute;
}

function indiaWallTime(dateParts, minutes) {
    return new Date(Date.UTC(dateParts.year, dateParts.month - 1, dateParts.day) + (minutes - 330) * 60_000);
}

function scheduleWindowForDay(schedule, dateParts) {
    const workingDays = parseWorkingDays(schedule.working_days);
    const opening = timeToMinutes(schedule.opening_time);
    const closing = timeToMinutes(schedule.closing_time);
    if (!workingDays.includes(dateParts.weekday) || opening === null || closing === null || opening >= closing) {
        return null;
    }
    return {
        start: indiaWallTime(dateParts, opening),
        end: indiaWallTime(dateParts, closing)
    };
}

function getHospitalScheduleStatus(schedule, now = new Date()) {
    const workingDays = parseWorkingDays(schedule.working_days);
    const opening = timeToMinutes(schedule.opening_time);
    const closing = timeToMinutes(schedule.closing_time);
    if (!workingDays.length || opening === null || closing === null || opening >= closing) {
        return { status: "unconfigured", isOpen: null, nextOpeningAt: null, workingDays };
    }

    const today = getIndiaDateParts(now);
    const todayWindow = scheduleWindowForDay(schedule, today);
    const nowTime = getIndiaMinutes(now);
    const isOpen = Boolean(todayWindow && nowTime >= opening && nowTime < closing);
    let nextOpeningAt = null;
    if (!isOpen) {
        for (let offset = 0; offset < 8; offset += 1) {
            const window = scheduleWindowForDay(schedule, getIndiaDateParts(now, offset));
            if (window && window.start > now) {
                nextOpeningAt = window.start.toISOString();
                break;
            }
        }
    }
    return { status: isOpen ? "open" : "closed", isOpen, nextOpeningAt, workingDays };
}

function getNextDoctorSlot(doctor, hospital, earliest, now, skipUnavailableToday) {
    const hospitalDays = parseWorkingDays(hospital.working_days);
    const doctorDays = parseWorkingDays(doctor.working_days);
    const hospitalOpening = timeToMinutes(hospital.opening_time);
    const hospitalClosing = timeToMinutes(hospital.closing_time);
    const doctorOpening = timeToMinutes(doctor.opening_time);
    const doctorClosing = timeToMinutes(doctor.closing_time);
    const duration = Number(doctor.consultation_minutes);
    if (
        !hospitalDays.length ||
        !doctorDays.length ||
        [hospitalOpening, hospitalClosing, doctorOpening, doctorClosing].some((time) => time === null) ||
        hospitalOpening >= hospitalClosing ||
        doctorOpening >= doctorClosing ||
        !Number.isInteger(duration) ||
        duration < 1
    ) {
        return null;
    }

    const currentDay = getIndiaDateParts(now);
    for (let offset = 0; offset < 15; offset += 1) {
        const dateParts = getIndiaDateParts(earliest, offset);
        if (!hospitalDays.includes(dateParts.weekday) || !doctorDays.includes(dateParts.weekday)) {
            continue;
        }
        if (
            skipUnavailableToday &&
            dateParts.year === currentDay.year &&
            dateParts.month === currentDay.month &&
            dateParts.day === currentDay.day
        ) {
            continue;
        }
        const opening = Math.max(hospitalOpening, doctorOpening);
        const closing = Math.min(hospitalClosing, doctorClosing);
        if (closing - opening < duration) {
            continue;
        }
        const shiftStart = indiaWallTime(dateParts, opening);
        const shiftEnd = indiaWallTime(dateParts, closing);
        const start = new Date(Math.max(shiftStart.getTime(), earliest.getTime()));
        if (start < shiftEnd && start.getTime() + duration * 60_000 <= shiftEnd.getTime()) {
            return { start, end: shiftEnd };
        }
    }
    return null;
}

function toUtcDate(value) {
    if (!value) {
        return null;
    }
    if (value instanceof Date) {
        return value;
    }
    const text = String(value);
    const normalized = /(?:Z|[+-][0-9]{2}(?::?[0-9]{2})?)$/i.test(text)
        ? text
        : `${text.replace(" ", "T")}Z`;
    const date = new Date(normalized);
    return Number.isNaN(date.getTime()) ? null : date;
}

async function getDoctorList(hospitalKey, hospitalSchedule, now = new Date()) {
    const records = await dbAll(
        `SELECT id, hospital_key, doctor_name, specialization, availability_status,
                opening_time, closing_time, working_days, consultation_minutes
         FROM doctors
         WHERE hospital_key = ? AND is_active = ${usePostgres ? "TRUE" : "1"}
         ORDER BY doctor_name, id`,
        [hospitalKey]
    );
    const servingTokens = await dbAll(
        `SELECT doctor_id, called_at FROM tokens
         WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL
           AND lower(status) = 'serving' AND doctor_id IS NOT NULL`,
        [hospitalKey]
    );
    const servingByDoctor = new Map(servingTokens.map((token) => [Number(token.doctor_id), token]));
    return records.map((doctor) => {
        const id = Number(doctor.id);
        const servingToken = servingByDoctor.get(id);
        const calledAt = toUtcDate(servingToken?.called_at);
        const availableAt = servingToken && calledAt
            ? new Date(Math.max(now.getTime(), calledAt.getTime() + Number(doctor.consultation_minutes) * 60_000))
            : now;
        const workingDays = parseWorkingDays(doctor.working_days);
        const isScheduledNow = Boolean(
            getHospitalScheduleStatus(hospitalSchedule, now).isOpen &&
            scheduleWindowForDay(doctor, getIndiaDateParts(now)) &&
            getIndiaMinutes(now) >= Math.max(
                timeToMinutes(hospitalSchedule.opening_time) ?? 1440,
                timeToMinutes(doctor.opening_time) ?? 1440
            ) &&
            getIndiaMinutes(now) < Math.min(
                timeToMinutes(hospitalSchedule.closing_time) ?? 0,
                timeToMinutes(doctor.closing_time) ?? 0
            )
        );
        const available = doctor.availability_status === "available" && isScheduledNow && !servingToken;
        const nextSlot = available
            ? { start: now }
            : getNextDoctorSlot(
                doctor,
                hospitalSchedule,
                availableAt,
                now,
                doctor.availability_status === "unavailable"
            );
        return {
            ...doctor,
            workingDays,
            available,
            availabilityLabel: available ? "Available" : servingToken ? "In consultation" : "Not Available",
            nextAvailableAt: nextSlot?.start.toISOString() || null
        };
    });
}

function parseTokenNumber(value) {
    return Number.parseInt(String(value).replace(/\D/g, ""), 10);
}

async function getTokenEstimate(hospitalKey, token, hospitalSchedule, now = new Date()) {
    const tokenNumber = parseTokenNumber(token.token_number);
    const people = await dbAll(
        `SELECT id, token_number, status, doctor_id, called_at
         FROM tokens
         WHERE COALESCE(hospital_key, 'legacy') = ?
           AND archived_at IS NULL
           AND lower(status) IN ('waiting', 'serving')
           AND ${tokenNumberSql("token_number")} <= ?
         ORDER BY ${tokenNumberSql("token_number")}`,
        [hospitalKey, tokenNumber]
    );
    const peopleAhead = people.filter((item) => parseTokenNumber(item.token_number) < tokenNumber).length;
    if (String(token.status).toLowerCase() === "served" || String(token.status).toLowerCase() === "cancelled") {
        return { peopleAhead: 0, estimatedWaitMinutes: null, estimatedConsultationStartAt: null, estimatedConsultationEndAt: null, doctor: null };
    }

    const doctors = await getDoctorList(hospitalKey, hospitalSchedule, now);
    if (String(token.status).toLowerCase() === "serving") {
        const doctor = doctors.find((item) => Number(item.id) === Number(token.doctor_id));
        const start = toUtcDate(token.called_at);
        if (!doctor || !start) {
            return { peopleAhead, estimatedWaitMinutes: null, estimatedConsultationStartAt: null, estimatedConsultationEndAt: null, doctor: doctor || null };
        }
        const end = new Date(start.getTime() + Number(doctor.consultation_minutes) * 60_000);
        return {
            peopleAhead,
            estimatedWaitMinutes: 0,
            estimatedConsultationStartAt: start.toISOString(),
            estimatedConsultationEndAt: end.toISOString(),
            doctor
        };
    }
    if (!doctors.length) {
        return { peopleAhead, estimatedWaitMinutes: null, estimatedConsultationStartAt: null, estimatedConsultationEndAt: null, doctor: null };
    }

    const freeAt = new Map();
    for (const doctor of doctors) {
        const initialSlot = getNextDoctorSlot(
            doctor,
            hospitalSchedule,
            now,
            now,
            doctor.availability_status === "unavailable"
        );
        freeAt.set(Number(doctor.id), initialSlot?.start || null);
    }

    for (const person of people.filter((item) => parseTokenNumber(item.token_number) < tokenNumber)) {
        const status = String(person.status).toLowerCase();
        if (status === "serving") {
            const doctor = doctors.find((item) => Number(item.id) === Number(person.doctor_id));
            if (!doctor) {
                continue;
            }
            const calledAt = toUtcDate(person.called_at) || now;
            const doctorFinish = calledAt.getTime() + Number(doctor.consultation_minutes) * 60_000;
            const completion = new Date(Math.max(now.getTime(), doctorFinish));
            const nextSlot = getNextDoctorSlot(doctor, hospitalSchedule, completion, now, false);
            freeAt.set(Number(doctor.id), nextSlot?.start || null);
            continue;
        }

        let selectedDoctor = null;
        let selectedSlot = null;
        for (const doctor of doctors) {
            const doctorFreeAt = freeAt.get(Number(doctor.id));
            if (!doctorFreeAt) {
                continue;
            }
            const slot = getNextDoctorSlot(doctor, hospitalSchedule, doctorFreeAt, now, false);
            if (slot && (!selectedSlot || slot.start < selectedSlot.start)) {
                selectedDoctor = doctor;
                selectedSlot = slot;
            }
        }
        if (selectedDoctor && selectedSlot) {
            const completion = new Date(selectedSlot.start.getTime() + Number(selectedDoctor.consultation_minutes) * 60_000);
            const nextSlot = getNextDoctorSlot(selectedDoctor, hospitalSchedule, completion, now, false);
            freeAt.set(Number(selectedDoctor.id), nextSlot?.start || null);
        }
    }

    let selectedDoctor = null;
    let selectedSlot = null;
    for (const doctor of doctors) {
        const doctorFreeAt = freeAt.get(Number(doctor.id));
        if (!doctorFreeAt) {
            continue;
        }
        const slot = getNextDoctorSlot(doctor, hospitalSchedule, doctorFreeAt, now, false);
        if (slot && (!selectedSlot || slot.start < selectedSlot.start)) {
            selectedDoctor = doctor;
            selectedSlot = slot;
        }
    }
    if (!selectedDoctor || !selectedSlot) {
        return { peopleAhead, estimatedWaitMinutes: null, estimatedConsultationStartAt: null, estimatedConsultationEndAt: null, doctor: null };
    }
    const estimatedConsultationEndAt = new Date(
        selectedSlot.start.getTime() + Number(selectedDoctor.consultation_minutes) * 60_000
    );
    return {
        peopleAhead,
        estimatedWaitMinutes: Math.max(0, Math.ceil((selectedSlot.start.getTime() - now.getTime()) / 60_000)),
        estimatedConsultationStartAt: selectedSlot.start.toISOString(),
        estimatedConsultationEndAt: estimatedConsultationEndAt.toISOString(),
        doctor: selectedDoctor
    };
}

function serializeWorkingDays(days) {
    return JSON.stringify([...new Set(days)].sort());
}

function validateScheduleTimes(openingTime, closingTime, workingDays) {
    const opening = timeToMinutes(openingTime);
    const closing = timeToMinutes(closingTime);
    const validDays = Array.isArray(workingDays) &&
        workingDays.length > 0 &&
        workingDays.every((day) => Number.isInteger(day) && validWeekdays.has(day)) &&
        new Set(workingDays).size === workingDays.length;
    return opening !== null && closing !== null && opening < closing && validDays;
}

function validWorkingDays(days, allowEmpty = false) {
    return Array.isArray(days) &&
        (allowEmpty && days.length === 0 || days.length > 0) &&
        days.every((day) => Number.isInteger(day) && validWeekdays.has(day)) &&
        new Set(days).size === days.length;
}

app.get("/api/test", (req, res) => {
    res.json({ success: true, message: "Backend API is working!" });
});

app.get("/api/queue/hospitals", (req, res) => {
    handleDatabaseOperation(res, async () => {
        const settings = await dbAll(
            "SELECT hospital_key, opening_time, closing_time, working_days, doctor_status FROM hospital_queue_settings"
        );
        const settingsByKey = new Map(settings.map((item) => [item.hospital_key, item]));
        const now = new Date();
        const hospitals = await Promise.all(queueHospitals.map(async (hospital) => {
            const setting = settingsByKey.get(hospital.key) || {};
            const schedule = {
                opening_time: setting.opening_time,
                closing_time: setting.closing_time,
                working_days: setting.working_days
            };
            const scheduleStatus = getHospitalScheduleStatus(schedule, now);
            const doctors = await getDoctorList(hospital.key, schedule, now);
            const activeDoctor = doctors.find((doctor) => doctor.available);
            const nextDoctor = doctors
                .filter((doctor) => doctor.nextAvailableAt)
                .sort((first, second) => first.nextAvailableAt.localeCompare(second.nextAvailableAt))[0];
            return {
                ...hospital,
                openingTime: setting.opening_time || null,
                closingTime: setting.closing_time || null,
                workingDays: scheduleStatus.workingDays,
                scheduleStatus: scheduleStatus.status,
                isOpen: scheduleStatus.isOpen,
                nextOpeningAt: scheduleStatus.nextOpeningAt,
                doctorStatus: doctors.length
                    ? (activeDoctor ? "available" : "unavailable")
                    : (setting.doctor_status || "unknown"),
                doctors,
                nextDoctorAvailableAt: activeDoctor ? now.toISOString() : (nextDoctor?.nextAvailableAt || null)
            };
        }));
        res.json({
            success: true,
            hospitals
        });
    }, "Failed to retrieve hospital availability.");
});

app.get("/api/auth/mode", (req, res) => {
    res.json({ success: true, authenticationRequired: isProtectedRuntime() });
});

app.post("/api/auth/login", async (req, res) => {
    if (!isProtectedRuntime()) {
        return res.status(404).json({ success: false, message: "Hosted administrator sign-in is not enabled in local demo mode." });
    }

    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || email.length > 254 || !password || password.length > 256) {
        return res.status(400).json({ success: false, message: "Enter a valid email address and password." });
    }

    try {
        const session = await signInWithPassword(email, password);
        res.cookie(sessionCookieName, session.sessionCookie, getSessionCookieOptions());
        return res.json({ success: true, user: { email: session.email } });
    } catch (error) {
        if ([401, 403, 429].includes(error.status)) {
            return res.status(error.status).json({ success: false, message: error.message });
        }
        console.error("Firebase administrator sign-in failed:", error.message);
        return res.status(503).json({ success: false, message: "Administrator sign-in is temporarily unavailable." });
    }
});

app.get("/api/auth/session", requireAdmin, (req, res) => {
    if (!req.admin) {
        return res.status(401).json({ success: false, message: "Administrator sign-in is required." });
    }
    res.json({ success: true, user: req.admin });
});

app.post("/api/auth/logout", (req, res) => {
    res.clearCookie(sessionCookieName, {
        httpOnly: true,
        secure: isProtectedRuntime(),
        sameSite: "strict",
        path: "/"
    });
    res.json({ success: true });
});

app.post("/api/registrations", (req, res) => {
    const body = req.body || {};
    const name = typeof body.patientName === "string" ? body.patientName.trim() : "";
    const ageText = String(body.patientAge ?? "");
    const age = Number(ageText);
    const gender = body.patientGender;
    const phone = typeof body.patientPhone === "string" ? body.patientPhone.trim() : "";
    const problem = typeof body.healthProblem === "string" ? body.healthProblem.trim() : "";
    const department = body.department;
    const registrationKey = typeof body.registrationKey === "string" ? body.registrationKey.trim() : "";
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(body.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    const hospital = queueHospitals.find((item) => item.key === hospitalKey);
    const validDepartment = departmentOptions.has(department)
        && (!hospital || hospital.departments.includes(department));

    if (
        !/^[\p{L} ]+$/u.test(name) ||
        name.length > 100 ||
        !/^[0-9]+$/.test(ageText) ||
        !Number.isInteger(age) ||
        age < 1 ||
        age > 120 ||
        !genderOptions.has(gender) ||
        !/^[0-9]{10}$/.test(phone) ||
        !problem ||
        problem.length > 500 ||
        !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(registrationKey) ||
        !validDepartment
    ) {
        return res.status(400).json({ success: false, message: "Enter valid patient details." });
    }

    handleDatabaseOperation(res, async () => {
        const registration = await withTransaction(async () => {
            const settings = await dbGet(
                `SELECT max_tokens, opening_time, closing_time, working_days, doctor_status
                 FROM hospital_queue_settings WHERE hospital_key = ?${usePostgres ? " FOR UPDATE" : ""}`,
                [hospitalKey]
            );
            if (!settings) {
                throw new Error("Queue settings are missing.");
            }
            const existing = await dbGet(
                `SELECT tokens.id, tokens.token_number, tokens.status, tokens.doctor_id, tokens.called_at, tokens.created_at,
                        tokens.archived_at,
                        tokens.hospital_key, patients.id AS patient_id, patients.patient_name, patients.age,
                        patients.gender, patients.phone, patients.health_problem, patients.department
                 FROM tokens JOIN patients ON patients.id = tokens.patient_id
                 WHERE tokens.registration_key = ?`,
                [registrationKey]
            );
            if (existing) {
                const matchesRequest =
                    String(existing.hospital_key || legacyHospitalKey) === hospitalKey &&
                    existing.patient_name === name &&
                    Number(existing.age) === age &&
                    existing.gender === gender &&
                    existing.phone === phone &&
                    existing.health_problem === problem &&
                    existing.department === department;
                if (!matchesRequest) {
                    throw requestError(409, "This registration request key was already used for different patient details.");
                }
                if (existing.archived_at) {
                    throw requestError(409, "This registration was cleared from the active queue. Submit a new registration to receive a new token.");
                }
                const estimate = await getTokenEstimate(hospitalKey, existing, settings);
                const queue = await dbGet(
                    `SELECT COUNT(CASE WHEN archived_at IS NULL THEN 1 END) AS registered_count,
                            COUNT(CASE WHEN archived_at IS NULL AND lower(status) = 'waiting' THEN 1 END) AS waiting_count,
                            COALESCE(MAX(CASE WHEN archived_at IS NULL AND lower(status) = 'serving' THEN ${tokenNumberSql("token_number")} END), 0) AS current_token
                     FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ?`,
                    [hospitalKey]
                );
                return {
                    idempotent: true,
                    statusCode: 200,
                    patientId: existing.patient_id,
                    registeredCount: Number(queue.registered_count),
                    waitingCount: Number(queue.waiting_count || 0),
                    maxTokens: Number(settings.max_tokens),
                    currentToken: Number(queue.current_token),
                    token: {
                        id: existing.id,
                        tokenNumber: existing.token_number,
                        patientName: name,
                        department,
                        hospitalKey,
                        hospitalName: hospital?.name || "Legacy / unassigned registrations",
                        status: existing.status,
                        registeredAt: toUtcDate(existing.created_at)?.toISOString() || null,
                        ...estimate
                    }
                };
            }

            if (hospitalKey !== legacyHospitalKey) {
                const scheduleStatus = getHospitalScheduleStatus(settings);
                if (scheduleStatus.status === "closed") {
                    throw requestError(409, "This facility is closed. Select a hospital that is open or return at its next opening time.");
                }
            }

            const counts = await dbGet(
                `SELECT COUNT(CASE WHEN archived_at IS NULL THEN 1 END) AS registered_count,
                        COALESCE(MAX(${tokenNumberSql("token_number")}), 0) AS last_token
                 FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ?`,
                [hospitalKey]
            );
            const registeredCount = Number(counts.registered_count);
            const maxTokens = Number(settings.max_tokens);
            const lastToken = Number(counts.last_token);
            if (![registeredCount, maxTokens, lastToken].every(Number.isFinite)) {
                throw new Error("Queue settings contain invalid numeric values.");
            }
            if (registeredCount >= maxTokens) {
                throw requestError(409, "Today's queue is full. Please try again later.");
            }

            const tokenNumber = String(lastToken + 1);
            const patient = await dbRun(
                `INSERT INTO patients
                    (patient_name, age, gender, phone, health_problem, department, hospital_key)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [name, age, gender, phone, problem, department, hospitalKey === legacyHospitalKey ? null : hospitalKey]
            );
            const generationTime = new Date();
            const token = await dbRun(
                `INSERT INTO tokens (token_number, patient_id, department, hospital_key, registration_key, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [tokenNumber, patient.lastID, department, hospitalKey === legacyHospitalKey ? null : hospitalKey, registrationKey, generationTime.toISOString()]
            );
            const tokenRecord = await dbGet("SELECT created_at FROM tokens WHERE id = ?", [token.lastID]);
            const serving = await dbGet(
                `SELECT COALESCE(MAX(${tokenNumberSql("token_number")}), 0) AS current_token
                 FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL
                   AND lower(status) = 'serving'`,
                [hospitalKey]
            );
            const waiting = await dbGet(
                "SELECT COUNT(*) AS waiting_count FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL AND lower(status) = 'waiting'",
                [hospitalKey]
            );
            const estimate = await getTokenEstimate(hospitalKey, {
                id: token.lastID,
                token_number: tokenNumber,
                status: "Waiting",
                doctor_id: null,
                called_at: null
            }, settings);

            return {
                idempotent: false,
                statusCode: 201,
                patientId: patient.lastID,
                registeredCount: registeredCount + 1,
                waitingCount: Number(waiting.waiting_count),
                maxTokens,
                currentToken: Number(serving.current_token),
                token: {
                    id: token.lastID,
                    tokenNumber,
                    patientName: name,
                    department,
                    hospitalKey,
                    hospitalName: hospital?.name || "Legacy / unassigned registrations",
                    status: "Waiting",
                    registeredAt: toUtcDate(tokenRecord.created_at)?.toISOString() || null,
                    ...estimate
                }
            };
        });
        const { statusCode, ...payload } = registration;
        res.status(statusCode).json({
            success: true,
            message: "Patient registered successfully.",
            ...payload
        });
    }, "Failed to register patient.");
});

app.get("/api/patients", requireAdmin, (req, res) => {
    handleDatabaseOperation(res, async () => {
        const patients = await dbAll("SELECT * FROM patients ORDER BY id DESC");
        res.json({ success: true, patients });
    }, "Failed to retrieve patients.");
});

app.get("/api/queue", (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.query.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    handleDatabaseOperation(res, async () => {
        const queue = await dbGet(
            `SELECT hospital_queue_settings.max_tokens,
                    hospital_queue_settings.opening_time,
                    hospital_queue_settings.closing_time,
                    hospital_queue_settings.working_days,
                    hospital_queue_settings.doctor_status,
                    COUNT(tokens.id) AS registered_count,
                    COALESCE(SUM(CASE WHEN lower(tokens.status) = 'waiting' THEN 1 ELSE 0 END), 0) AS waiting_count,
                    COALESCE(SUM(CASE WHEN lower(tokens.status) = 'serving' THEN 1 ELSE 0 END), 0) AS serving_count,
                    COALESCE(SUM(CASE WHEN lower(tokens.status) = 'served' THEN 1 ELSE 0 END), 0) AS completed_count,
                    COALESCE(SUM(CASE WHEN lower(tokens.status) = 'cancelled' THEN 1 ELSE 0 END), 0) AS cancelled_count,
                    COALESCE(MAX(CASE WHEN lower(tokens.status) IN ('serving', 'served') THEN
                        ${tokenNumberSql("tokens.token_number")}
                    END), 0) AS current_token,
                    COALESCE(MIN(CASE WHEN lower(tokens.status) = 'serving' THEN
                        ${tokenNumberSql("tokens.token_number")}
                    END), 0) AS serving_token,
                    MIN(CASE WHEN lower(tokens.status) = 'waiting' THEN
                        ${tokenNumberSql("tokens.token_number")}
                    END) AS next_token
             FROM hospital_queue_settings
             LEFT JOIN tokens ON COALESCE(tokens.hospital_key, 'legacy') = hospital_queue_settings.hospital_key
                              AND tokens.archived_at IS NULL
             WHERE hospital_queue_settings.hospital_key = ?`,
            [hospitalKey]
        );
        if (!queue) {
            throw new Error("Queue settings are missing.");
        }
        const now = new Date();
        const scheduleStatus = getHospitalScheduleStatus(queue, now);
        const doctors = await getDoctorList(hospitalKey, queue, now);
        let estimate = null;
        if (queue.next_token !== null && queue.next_token !== undefined) {
            const nextToken = await dbGet(
                `SELECT id, token_number, status, doctor_id, called_at
                 FROM tokens
                 WHERE COALESCE(hospital_key, 'legacy') = ?
                   AND archived_at IS NULL
                   AND ${tokenNumberSql("token_number")} = ?
                 LIMIT 1`,
                [hospitalKey, Number(queue.next_token)]
            );
            if (nextToken) {
                estimate = await getTokenEstimate(hospitalKey, nextToken, queue, now);
            }
        }
        queue.current_token = Number(queue.current_token);
        queue.serving_token = Number(queue.serving_token);
        queue.next_token = queue.next_token === null ? null : Number(queue.next_token);
        queue.schedule_status = scheduleStatus.status;
        queue.is_open = scheduleStatus.isOpen;
        queue.next_opening_at = scheduleStatus.nextOpeningAt;
        queue.working_days = scheduleStatus.workingDays;
        queue.doctor_status = doctors.length
            ? (doctors.some((doctor) => doctor.available) ? "available" : "unavailable")
            : (queue.doctor_status || "unknown");
        queue.doctors = doctors;
        queue.available_doctor_count = doctors.filter((doctor) => doctor.available).length;
        queue.estimated_wait_minutes = estimate?.estimatedWaitMinutes ?? null;
        queue.estimated_consultation_start_at = estimate?.estimatedConsultationStartAt || null;
        queue.estimated_doctor = estimate?.doctor || null;
        res.json({ success: true, queue });
    }, "Failed to retrieve queue settings.");
});

app.post("/api/queue/next", requireAdmin, (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.body?.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    if (hospitalKey === legacyHospitalKey) {
        return res.status(409).json({ success: false, message: "Choose a hospital with configured doctor schedules before calling the next patient." });
    }

    handleDatabaseOperation(res, async () => {
        const result = await withTransaction(async () => {
            const hospital = await dbGet(
                `SELECT opening_time, closing_time, working_days, doctor_status
                 FROM hospital_queue_settings WHERE hospital_key = ?${usePostgres ? " FOR UPDATE" : ""}`,
                [hospitalKey]
            );
            if (!hospital) {
                throw requestError(404, "Hospital queue settings were not found.");
            }
            const status = getHospitalScheduleStatus(hospital);
            if (!status.isOpen) {
                throw requestError(409, "The hospital is not open according to its configured schedule.");
            }
            const nextToken = await dbGet(
                `SELECT id, token_number, department
                 FROM tokens
                 WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL
                   AND lower(status) = 'waiting'
                 ORDER BY ${tokenNumberSql("token_number")}
                 LIMIT 1`,
                [hospitalKey]
            );
            if (!nextToken) {
                throw requestError(409, "There are no waiting patients.");
            }
            const doctors = await getDoctorList(hospitalKey, hospital);
            const activeDoctorIds = await dbAll(
                "SELECT doctor_id FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL AND lower(status) = 'serving' AND doctor_id IS NOT NULL",
                [hospitalKey]
            );
            const busyIds = new Set(activeDoctorIds.map((row) => Number(row.doctor_id)));
            const doctor = doctors
                .filter((item) => item.available && !busyIds.has(Number(item.id)))
                .sort((first, second) => first.doctor_name.localeCompare(second.doctor_name))[0];
            if (!doctor) {
                throw requestError(409, doctors.length
                    ? "No doctor is available right now. Review the doctor's schedule and availability."
                    : "Add a doctor schedule before calling the next patient.");
            }
            const update = await dbRun(
                `UPDATE tokens
                 SET status = 'Serving', doctor_id = ?, called_at = CURRENT_TIMESTAMP
                 WHERE id = ? AND archived_at IS NULL AND lower(status) = 'waiting'`,
                [doctor.id, nextToken.id]
            );
            if (!update.changes) {
                throw requestError(409, "The queue changed before the next patient could be called. Refresh and try again.");
            }
            return { ...nextToken, doctor };
        });
        res.json({
            success: true,
            message: `${result.token_number} is now being served by ${result.doctor.doctor_name}.`,
            token: {
                id: result.id,
                tokenNumber: result.token_number,
                department: result.department,
                doctorName: result.doctor.doctor_name,
                specialization: result.doctor.specialization
            }
        });
    }, "Failed to call the next patient.");
});

app.put("/api/queue/limit", requireAdmin, (req, res) => {
    const maxTokens = Number(req.body?.maxTokens);
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.body?.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    if (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 1000) {
        return res.status(400).json({
            success: false,
            message: "Choose a whole-number limit from 1 to 1000."
        });
    }

    handleDatabaseOperation(res, async () => {
        await withTransaction(async () => {
            if (usePostgres) {
                await dbGet(
                    "SELECT hospital_key FROM hospital_queue_settings WHERE hospital_key = ? FOR UPDATE",
                    [hospitalKey]
                );
            }
            const { registered_count: registeredCount } = await dbGet(
                "SELECT COUNT(*) AS registered_count FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL",
                [hospitalKey]
            );
            if (maxTokens < registeredCount) {
                throw requestError(400, "The limit cannot be lower than the number of patients already registered.");
            }
            await dbRun("UPDATE hospital_queue_settings SET max_tokens = ? WHERE hospital_key = ?", [maxTokens, hospitalKey]);
            if (hospitalKey === legacyHospitalKey) {
                await dbRun("UPDATE queue_settings SET max_tokens = ? WHERE id = 1", [maxTokens]);
            }
        });
        res.json({ success: true, maxTokens, hospitalKey });
    }, "Failed to update queue settings.");
});

app.put("/api/queue/availability", requireAdmin, (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.body?.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }

    const openingValue = typeof req.body?.openingTime === "string" ? req.body.openingTime.trim() : null;
    const closingValue = typeof req.body?.closingTime === "string" ? req.body.closingTime.trim() : null;
    const openingTime = openingValue || null;
    const closingTime = closingValue || null;
    const rawWorkingDays = req.body?.workingDays;
    const workingDays = parseWorkingDays(rawWorkingDays);
    const doctorStatus = req.body?.doctorStatus;
    if (
        hospitalKey === legacyHospitalKey ||
        openingValue === null ||
        closingValue === null ||
        !validWorkingDays(rawWorkingDays, !openingTime) ||
        (openingTime && !validateScheduleTimes(openingTime, closingTime, rawWorkingDays)) ||
        (!openingTime && (closingTime || workingDays.length)) ||
        (doctorStatus !== undefined && !["unknown", "available", "unavailable"].includes(doctorStatus))
    ) {
        return res.status(400).json({
            success: false,
            message: "Set both valid hours and at least one working day, or clear all schedule fields."
        });
    }

    handleDatabaseOperation(res, async () => {
        const result = await dbRun(
            `UPDATE hospital_queue_settings
             SET opening_time = ?, closing_time = ?, working_days = ?,
                 doctor_status = COALESCE(?, doctor_status)
             WHERE hospital_key = ?`,
            [openingTime, closingTime, openingTime ? serializeWorkingDays(workingDays) : null, doctorStatus || null, hospitalKey]
        );
        if (!result.changes) {
            throw requestError(404, "Hospital queue settings were not found.");
        }
        res.json({
            success: true,
            hospitalKey,
            openingTime,
            closingTime,
            workingDays: openingTime ? workingDays : [],
            doctorStatus: doctorStatus || undefined
        });
    }, "Failed to update hospital availability.");
});

app.post("/api/doctors", requireAdmin, (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.body?.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    const body = req.body || {};
    const doctorName = typeof body.doctorName === "string" ? body.doctorName.trim() : "";
    const specialization = typeof body.specialization === "string" ? body.specialization.trim() : "";
    const openingTime = typeof body.openingTime === "string" ? body.openingTime.trim() : "";
    const closingTime = typeof body.closingTime === "string" ? body.closingTime.trim() : "";
    const workingDays = parseWorkingDays(body.workingDays);
    const availabilityStatus = body.availabilityStatus;
    const consultationMinutes = Number(body.consultationMinutes);
    if (
        hospitalKey === legacyHospitalKey ||
        !doctorName ||
        doctorName.length > 100 ||
        !specialization ||
        specialization.length > 100 ||
        !validWorkingDays(body.workingDays) ||
        !validateScheduleTimes(openingTime, closingTime, body.workingDays) ||
        !["available", "unavailable"].includes(availabilityStatus) ||
        !Number.isInteger(consultationMinutes) ||
        consultationMinutes < 1 ||
        consultationMinutes > 240
    ) {
        return res.status(400).json({ success: false, message: "Enter valid doctor details, working hours, days and consultation duration." });
    }

    handleDatabaseOperation(res, async () => {
        const result = await dbRun(
            `INSERT INTO doctors
                (hospital_key, doctor_name, specialization, availability_status, opening_time, closing_time, working_days, consultation_minutes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            [hospitalKey, doctorName, specialization, availabilityStatus, openingTime, closingTime, serializeWorkingDays(workingDays), consultationMinutes]
        );
        res.status(201).json({ success: true, doctorId: result.lastID, message: "Doctor schedule saved." });
    }, "Failed to save doctor schedule.");
});

app.put("/api/doctors/:id", requireAdmin, (req, res) => {
    const doctorId = req.params.id;
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.body?.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    const body = req.body || {};
    const doctorName = typeof body.doctorName === "string" ? body.doctorName.trim() : "";
    const specialization = typeof body.specialization === "string" ? body.specialization.trim() : "";
    const openingTime = typeof body.openingTime === "string" ? body.openingTime.trim() : "";
    const closingTime = typeof body.closingTime === "string" ? body.closingTime.trim() : "";
    const workingDays = parseWorkingDays(body.workingDays);
    const availabilityStatus = body.availabilityStatus;
    const consultationMinutes = Number(body.consultationMinutes);
    if (
        !/^[1-9][0-9]*$/.test(doctorId) ||
        hospitalKey === legacyHospitalKey ||
        !doctorName ||
        doctorName.length > 100 ||
        !specialization ||
        specialization.length > 100 ||
        !validWorkingDays(body.workingDays) ||
        !validateScheduleTimes(openingTime, closingTime, body.workingDays) ||
        !["available", "unavailable"].includes(availabilityStatus) ||
        !Number.isInteger(consultationMinutes) ||
        consultationMinutes < 1 ||
        consultationMinutes > 240
    ) {
        return res.status(400).json({ success: false, message: "Enter valid doctor details, working hours, days and consultation duration." });
    }

    handleDatabaseOperation(res, async () => {
        const result = await dbRun(
            `UPDATE doctors
             SET doctor_name = ?, specialization = ?, availability_status = ?, opening_time = ?,
                 closing_time = ?, working_days = ?, consultation_minutes = ?, updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND hospital_key = ? AND is_active = ${usePostgres ? "TRUE" : "1"}`,
            [doctorName, specialization, availabilityStatus, openingTime, closingTime, serializeWorkingDays(workingDays), consultationMinutes, doctorId, hospitalKey]
        );
        if (!result.changes) {
            throw requestError(404, "Doctor schedule not found.");
        }
        res.json({ success: true, message: "Doctor schedule updated." });
    }, "Failed to update doctor schedule.");
});

app.delete("/api/doctors/:id", requireAdmin, (req, res) => {
    const doctorId = req.params.id;
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.query.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    if (!/^[1-9][0-9]*$/.test(doctorId) || hospitalKey === legacyHospitalKey) {
        return res.status(400).json({ success: false, message: "Choose a valid doctor and hospital." });
    }
    handleDatabaseOperation(res, async () => {
        const serving = await dbGet(
            "SELECT COUNT(*) AS count FROM tokens WHERE doctor_id = ? AND archived_at IS NULL AND lower(status) = 'serving'",
            [doctorId]
        );
        if (Number(serving.count) > 0) {
            throw requestError(409, "Complete the doctor's active consultation before removing this schedule.");
        }
        const result = await dbRun(
            `UPDATE doctors SET is_active = ${usePostgres ? "FALSE" : "0"}, updated_at = CURRENT_TIMESTAMP
             WHERE id = ? AND hospital_key = ? AND is_active = ${usePostgres ? "TRUE" : "1"}`,
            [doctorId, hospitalKey]
        );
        if (!result.changes) {
            throw requestError(404, "Doctor schedule not found.");
        }
        res.json({ success: true, message: "Doctor schedule removed." });
    }, "Failed to remove doctor schedule.");
});

app.get("/api/tokens", requireAdmin, (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.query.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    handleDatabaseOperation(res, async () => {
        const tokens = await dbAll(
            `SELECT tokens.id,
                    tokens.token_number,
                    patients.id AS patient_id,
                    patients.patient_name,
                    patients.age,
                    patients.gender,
                    patients.phone,
                    patients.health_problem,
                    tokens.department,
                    tokens.status,
                    tokens.hospital_key,
                    tokens.created_at,
                    tokens.called_at,
                    tokens.completed_at,
                    tokens.cancelled_at,
                    tokens.doctor_id,
                    doctors.doctor_name,
                    doctors.specialization AS doctor_specialization
             FROM tokens
             JOIN patients ON tokens.patient_id = patients.id
             LEFT JOIN doctors ON doctors.id = tokens.doctor_id
             WHERE COALESCE(tokens.hospital_key, 'legacy') = ? AND tokens.archived_at IS NULL
             ORDER BY ${tokenNumberSql("tokens.token_number")}`,
            [hospitalKey]
        );
        res.json({ success: true, tokens });
    }, "Failed to retrieve tokens.");
});

app.get("/api/tokens/:tokenNumber", (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.query.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    const suppliedToken = req.params.tokenNumber.toUpperCase().replace(/^T-?/, "");
    if (!/^[0-9]+$/.test(suppliedToken) || Number(suppliedToken) < 1) {
        return res.status(400).json({ success: false, message: "Enter a valid token number." });
    }
    const number = Number(suppliedToken);
    if (!Number.isSafeInteger(number)) {
        return res.status(400).json({ success: false, message: "Enter a valid token number." });
    }

    handleDatabaseOperation(res, async () => {
        const token = await dbGet(
            `SELECT tokens.id,
                    tokens.token_number,
                    tokens.department,
                    tokens.status,
                    tokens.created_at,
                    tokens.called_at,
                    tokens.completed_at,
                    tokens.cancelled_at,
                    tokens.doctor_id,
                    doctors.doctor_name,
                    doctors.specialization AS doctor_specialization
             FROM tokens
             JOIN patients ON tokens.patient_id = patients.id
             LEFT JOIN doctors ON doctors.id = tokens.doctor_id
             WHERE ${tokenNumberSql("tokens.token_number")} = ?
               AND COALESCE(tokens.hospital_key, 'legacy') = ?
             LIMIT 1`,
            [number, hospitalKey]
        );
        if (!token) {
            throw requestError(404, "Token not found.");
        }
        const [hospital, queue] = await Promise.all([
            dbGet(
                "SELECT opening_time, closing_time, working_days, doctor_status FROM hospital_queue_settings WHERE hospital_key = ?",
                [hospitalKey]
            ),
            dbGet(
                `SELECT COALESCE(MAX(CASE WHEN lower(status) IN ('serving', 'served') THEN ${tokenNumberSql("token_number")} END), 0) AS current_token,
                        COALESCE(MAX(CASE WHEN lower(status) = 'serving' THEN ${tokenNumberSql("token_number")} END), 0) AS serving_token
                 FROM tokens WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL`,
                [hospitalKey]
            )
        ]);
        const estimate = await getTokenEstimate(hospitalKey, token, hospital || {});
        res.json({
            success: true,
            token: {
                ...token,
                registeredAt: toUtcDate(token.created_at)?.toISOString() || null,
                ...estimate
            },
            peopleAhead: estimate.peopleAhead,
            currentToken: Number(queue.current_token),
            currentlyServingToken: Number(queue.serving_token)
        });
    }, "Failed to retrieve token.");
});

app.put("/api/tokens/:id/status", requireAdmin, (req, res) => {
    const tokenId = req.params.id;
    const { status } = req.body || {};
    if (!/^[1-9][0-9]*$/.test(tokenId) || !["Served", "Cancelled"].includes(status)) {
        return res.status(400).json({
            success: false,
            message: "A valid token ID and status (Served or Cancelled) are required."
        });
    }

    handleDatabaseOperation(res, async () => {
        await withTransaction(async () => {
            const token = await dbGet(
                `SELECT id, status, archived_at FROM tokens WHERE id = ?${usePostgres ? " FOR UPDATE" : ""}`,
                [tokenId]
            );
            if (!token) {
                throw requestError(404, "Token not found.");
            }
            if (token.archived_at) {
                throw requestError(409, "This token is no longer in the active queue.");
            }
            const currentStatus = String(token.status).toLowerCase();
            if (
                (status === "Served" && !["waiting", "serving"].includes(currentStatus)) ||
                (status === "Cancelled" && !["waiting", "serving"].includes(currentStatus))
            ) {
                throw requestError(409, "This token has already been completed or cancelled.");
            }
            await dbRun(
                `UPDATE tokens
                 SET status = ?,
                     completed_at = ${status === "Served" ? "CURRENT_TIMESTAMP" : "completed_at"},
                     cancelled_at = ${status === "Cancelled" ? "CURRENT_TIMESTAMP" : "cancelled_at"}
                 WHERE id = ? AND archived_at IS NULL`,
                [status, tokenId]
            );
        });
        res.json({ success: true, message: `Token marked ${status.toLowerCase()}.` });
    }, "Failed to update token status.");
});

app.delete("/api/queue", requireAdmin, (req, res) => {
    let hospitalKey;
    try {
        hospitalKey = getHospitalKey(req.query.hospitalKey);
    } catch (error) {
        return res.status(error.status).json({ success: false, message: error.message });
    }
    handleDatabaseOperation(res, async () => {
        await withTransaction(async () => {
            if (usePostgres) {
                await dbGet(
                    "SELECT hospital_key FROM hospital_queue_settings WHERE hospital_key = ? FOR UPDATE",
                    [hospitalKey]
                );
            }
            await dbRun(
                `UPDATE tokens
                 SET status = CASE WHEN lower(status) IN ('waiting', 'serving') THEN 'Cancelled' ELSE status END,
                     cancelled_at = CASE WHEN lower(status) IN ('waiting', 'serving') THEN CURRENT_TIMESTAMP ELSE cancelled_at END,
                     archived_at = CURRENT_TIMESTAMP
                 WHERE COALESCE(hospital_key, 'legacy') = ? AND archived_at IS NULL`,
                [hospitalKey]
            );
            await dbRun("UPDATE hospital_queue_settings SET max_tokens = 50 WHERE hospital_key = ?", [hospitalKey]);
            if (hospitalKey === legacyHospitalKey) {
                await dbRun("UPDATE queue_settings SET max_tokens = 50 WHERE id = 1");
            }
        });
        res.json({
            success: true,
            message: "Queue reset successfully. Patient records and token history were preserved.",
            maxTokens: 50,
            hospitalKey
        });
    }, "Failed to reset queue.");
});

app.post("/api/support", (req, res) => {
    const body = req.body || {};
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const issueType = typeof body.issueType === "string" ? body.issueType.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (
        !/^[\p{L} ]+$/u.test(name) ||
        name.length > 100 ||
        !/^[0-9]{10}$/.test(phone) ||
        !issueType ||
        issueType === "Other:" ||
        issueType.length > 150 ||
        !message ||
        message.length > 2000
    ) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid name, 10-digit phone number, issue type and message."
        });
    }

    handleDatabaseOperation(res, async () => {
        const result = await dbRun(
            `INSERT INTO support_requests (name, phone, issue_type, message)
             VALUES (?, ?, ?, ?)`,
            [name, phone, issueType, message]
        );
        res.status(201).json({
            success: true,
            message: "Your support request was saved. This project demo does not send alerts or provide real-time monitoring.",
            requestId: result.lastID
        });
    }, "Failed to submit support request.");
});

app.get("/api/support", requireAdmin, (req, res) => {
    handleDatabaseOperation(res, async () => {
        const requests = await dbAll(
            `SELECT id, name, phone, issue_type, message, created_at
             FROM support_requests
             ORDER BY created_at DESC, id DESC
             LIMIT 100`
        );
        res.json({ success: true, requests });
    }, "Failed to retrieve support requests.");
});

app.post("/api/emergency", requireAdmin, (req, res) => {
    const body = req.body || {};
    const name = typeof body.patientName === "string" ? body.patientName.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const emergencyType = typeof body.emergencyType === "string" ? body.emergencyType.trim() : "";
    const message = typeof body.message === "string" ? body.message.trim() : "";
    if (
        !/^[\p{L} ]+$/u.test(name) ||
        name.length > 100 ||
        !/^[0-9]{10}$/.test(phone) ||
        emergencyType.length > 100 ||
        message.length > 2000
    ) {
        return res.status(400).json({
            success: false,
            message: "Enter a valid patient name and 10-digit phone number."
        });
    }

    handleDatabaseOperation(res, async () => {
        const result = await dbRun(
            `INSERT INTO emergency_requests (patient_name, phone, emergency_type, message)
             VALUES (?, ?, ?, ?)`,
            [name, phone, emergencyType, message]
        );
        res.status(201).json({
            success: true,
            message: "This request is not monitored and cannot dispatch help. Call your local emergency number immediately.",
            requestId: result.lastID
        });
    }, "Failed to submit emergency request.");
});

app.get("/api/hospitals", (req, res) => {
    handleDatabaseOperation(res, async () => {
        const hospitals = await dbAll("SELECT * FROM hospitals ORDER BY category, name");
        res.json({ success: true, hospitals });
    }, "Failed to retrieve hospitals and clinics.");
});

app.use("/api", (req, res) => {
    res.status(404).json({ success: false, message: "API endpoint not found." });
});

app.use(express.static(path.join(__dirname, "..", "frontend")));

app.use((error, req, res, next) => {
    if (res.headersSent) {
        return next(error);
    }
    if (error.type === "entity.parse.failed") {
        return res.status(400).json({ success: false, message: "Request body must contain valid JSON." });
    }
    if (error.type === "entity.too.large") {
        return res.status(413).json({ success: false, message: "Request body is too large." });
    }

    console.error("Unhandled request error:", error.message);
    res.status(500).json({ success: false, message: "An unexpected server error occurred." });
});

module.exports = app;
