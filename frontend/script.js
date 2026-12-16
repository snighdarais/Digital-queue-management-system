const localHosts = new Set(['localhost', '127.0.0.1']);
const API_BASE_URL = localHosts.has(window.location.hostname) && window.location.port === '5500'
  ? 'http://127.0.0.1:5051'
  : '';
const defaultState = {
  patients: [],
  currentToken: 0,
  servingToken: 0,
  nextToken: null,
  maxTokens: 50,
  registeredCount: 0,
  waitingCount: 0,
  completedCount: 0,
  cancelledCount: 0,
  estimatedWaitMinutes: null
};
const LEGACY_QUEUE_KEY = 'legacy';
const queueTimeZone = 'Asia/Kolkata';
const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const facilityCategories = ['General Hospitals', 'Dental Clinics', 'Eye Clinics', 'Pediatric/Children\'s Clinics', 'Orthopedics', 'Emergency Hospitals', 'Other Clinics'];
const facilityQueueKeys = new Map([
  ['Taluk Government Hospital, Sullia', 'taluk-government-hospital'],
  ['Taluk Government Hospital, Sullia – children’s care', 'taluk-government-hospital'],
  ['Taluk Government Hospital, Sullia – Orthopaedics', 'taluk-government-hospital'],
  ['K.V.G. Medical College & Hospital', 'kvg-medical-college'],
  ['K.V.G. Medical College & Hospital – Pediatrics', 'kvg-medical-college'],
  ['K.V.G. Medical College & Hospital – Orthopaedics', 'kvg-medical-college'],
  ['Jyothi Hospital, Sullia', 'jyothi-hospital'],
  ['S.V.M. Hospital', 'svm-hospital'],
  ['KVG Dental College & Hospital', 'kvg-dental-college'],
  ['KVG Implant Centre', 'kvg-implant-centre'],
  ['Soonthodu Dental Care', 'soonthodu-dental-care'],
  ['Shilpa’s Dental Care', 'shilpas-dental-care'],
  ['Siri Dental Clinic', 'siri-dental-clinic'],
  ['Prasad Netralaya – Sullia', 'prasad-netralaya'],
  ['Maithri Pediatric Clinic', 'maithri-pediatric-clinic'],
  ['KVG Ayurveda Medical College & Hospital', 'kvg-ayurveda-hospital'],
  ['Shree Clinic', 'shree-clinic'],
  ['Krishna Clinic', 'krishna-clinic']
]);
const facilities = [
  { name: 'Taluk Government Hospital, Sullia', category: 'General Hospitals', location: 'Srirampete, NH 275, Sullia 574239', contact: '08257 230479', hours: 'Not verified; call the hospital to confirm OPD and emergency hours.', sources: [{ label: 'Karnataka hospital list', url: 'https://amkresourceinfo.com/wp-content/uploads/2023/03/KASS-Hospital-List.pdf' }] },
  { name: 'K.V.G. Medical College & Hospital', category: 'General Hospitals', location: 'Kurunjibag, Sullia 574327', contact: '08257 230316', hours: 'OPD reported Mon–Sat, 9:00 AM–5:00 PM; confirm with the hospital.', sources: [{ label: 'Official contact', url: 'https://kvgmch.org/contact-us/' }, { label: 'OPD hours listing', url: 'https://www.bajajfinservhealth.in/hospitals/dakshina-kannada/k-v-g-medical-college-and-hospital-sullia' }] },
  { name: 'Jyothi Hospital, Sullia', category: 'General Hospitals', location: 'Jyothi Circle, Main Road, Sullia 574239', contact: '08257 230411', hours: 'A listing reports Mon–Sat, 10:00 AM–2:00 PM; confirm directly.', sources: [{ label: 'Hospital contact listing', url: 'https://www.hospitalsnearme.in/karnataka-ka/jyothi-hospital-sullia/' }, { label: 'OPD hours listing', url: 'https://www.practo.com/sullia/hospital/jyothi-hospital-aivernad' }] },
  { name: 'S.V.M. Hospital', category: 'General Hospitals', location: 'Srirampete, Sullia 574239', contact: '08257 230203', hours: 'Not verified; call to confirm.', sources: [{ label: 'Local listing', url: 'https://www.onefivenine.com/india/Listing/Locality/hospitals/Dakshin-Kannad/Sulya/Mangalore-_1a-Mysore-_1a-Bangalore-Highway-Dakshina-Ka' }] },
  { name: 'KVG Dental College & Hospital', category: 'Dental Clinics', location: 'Kurunjibag, Sullia 574327', contact: '08257 235043 (registration)', hours: 'Mon–Fri, 9:00 AM–5:00 PM; Sat, 9:00 AM–1:00 PM; Sun closed.', sources: [{ label: 'Patient services and hours', url: 'https://kvgdentalcollege.org/patient-services/' }] },
  { name: 'KVG Implant Centre', category: 'Dental Clinics', location: '1st Floor, KVG Dental College & Hospital, Kurunjibag, Sullia 574327', contact: '90857 00700', hours: 'Mon–Sat, 9:00 AM–6:00 PM; Sun by appointment.', sources: [{ label: 'Official location', url: 'https://kvgimplantcentre.com/location' }, { label: 'Patient services and hours', url: 'https://kvgdentalcollege.org/patient-services/' }] },
  { name: 'Soonthodu Dental Care', category: 'Dental Clinics', location: 'Sulya Main Road, opposite KSRTC Bus Stand, Sullia 574239', contact: '08105 372717 / 99004 47440', hours: 'Mon–Sat, 9:30 AM–8:00 PM; Sun, 9:30 AM–1:00 PM (directory listing; confirm).', sources: [{ label: 'Business listing', url: 'https://www.bharatibiz.com/en/soonthodu-dental-care-081053-72717' }] },
  { name: 'Shilpa’s Dental Care', category: 'Dental Clinics', location: 'SH 88, Srirampete, Sullia 574239', contact: '09741 810949', hours: 'Not verified; call to confirm.', sources: [{ label: 'Local listing', url: 'https://www.onefivenine.com/india/Listing/Locality/hospitals/Dakshin-Kannad/Sulya/Mangalore-_1a-Mysore-Highway' }] },
  { name: 'Siri Dental Clinic', category: 'Dental Clinics', location: 'Devi Heights, Bellare, Sullia Taluk 574212', contact: 'Not found in the supplied listing.', hours: 'Listing reports Mon–Sat, 10:00 AM–2:00 PM; confirm with the clinic.', sources: [{ label: 'Clinic listing', url: 'https://www.practo.com/sullia/clinic/siri-dental-clinic-2-aivernad/about' }] },
  { name: 'Prasad Netralaya – Sullia', category: 'Eye Clinics', location: '1st Floor, Janatha Complex, Gandhi Nagar, Sullia 574239', contact: '08257 231956 / 87489 38629', hours: 'Hours not published in the source; call to confirm.', sources: [{ label: 'Official branch details', url: 'https://prasadnetralaya.com/contact/' }] },
  { name: 'K.V.G. Medical College & Hospital – Pediatrics', category: 'Pediatric/Children\'s Clinics', location: 'Kurunjibag, Sullia 574327', contact: '08257 230316', hours: 'General OPD reported Mon–Sat, 9:00 AM–5:00 PM; pediatric clinic schedule not verified.', sources: [{ label: 'Official hospital contact', url: 'https://kvgmch.org/contact-us/' }, { label: 'General OPD hours listing', url: 'https://www.bajajfinservhealth.in/hospitals/dakshina-kannada/k-v-g-medical-college-and-hospital-sullia' }] },
  { name: 'Taluk Government Hospital, Sullia – children’s care', category: 'Pediatric/Children\'s Clinics', location: 'Srirampete, NH 275, Sullia 574239', contact: '08257 230479', hours: 'Pediatric clinic schedule not verified.', sources: [{ label: 'Karnataka hospital list', url: 'https://amkresourceinfo.com/wp-content/uploads/2023/03/KASS-Hospital-List.pdf' }] },
  { name: 'Maithri Pediatric Clinic', category: 'Pediatric/Children\'s Clinics', location: 'Kedambady Complex, Shrirampete, Sullia Taluk', contact: 'Not listed in the supplied source.', hours: 'Listing reports Mon–Sat, 10:00 AM–2:00 PM; confirm with the clinic.', sources: [{ label: 'Clinic listing', url: 'https://www.practo.com/sullia/clinic/maithri-pediatric-clinic-aivernad' }] },
  { name: 'K.V.G. Medical College & Hospital – Orthopaedics', category: 'Orthopedics', location: 'Kurunjibag, Sullia 574327', contact: '08257 230316', hours: 'General OPD reported Mon–Sat, 9:00 AM–5:00 PM; orthopaedics schedule not verified.', sources: [{ label: 'Official hospital contact', url: 'https://kvgmch.org/contact-us/' }, { label: 'General OPD hours listing', url: 'https://www.bajajfinservhealth.in/hospitals/dakshina-kannada/k-v-g-medical-college-and-hospital-sullia' }] },
  { name: 'Taluk Government Hospital, Sullia – Orthopaedics', category: 'Orthopedics', location: 'Srirampete, NH 275, Sullia 574239', contact: '08257 230479', hours: 'Clinic schedule not verified.', sources: [{ label: 'Karnataka hospital list', url: 'https://amkresourceinfo.com/wp-content/uploads/2023/03/KASS-Hospital-List.pdf' }] },
  { name: 'K.V.G. Medical College & Hospital', category: 'Emergency Hospitals', location: 'Kurunjibag, Sullia 574327', contact: '08257 230316', availability: 'Listed as open 24 hours with emergency services; call to confirm current availability.', sources: [{ label: 'Official hospital contact', url: 'https://kvgmch.org/contact-us/' }, { label: '24-hour listing', url: 'https://www.bharatibiz.com/en/k-v-g-medical-college-hospital_1a-082572-32608' }] },
  { name: 'Jyothi Hospital, Sullia', category: 'Emergency Hospitals', location: 'Jyothi Circle, Main Road, Sullia 574239', contact: '08257 230411', availability: 'A hospital directory lists 24-hour emergency service; call to confirm current availability.', sources: [{ label: 'Hospital contact listing', url: 'https://www.hospitalsnearme.in/karnataka-ka/jyothi-hospital-sullia/' }, { label: 'Emergency service directory', url: 'https://www.bookmyhealthcare.com/Member/HospitalProfile?Hosp=Jyothi-Hospital&Hosp_Id=20180466' }] },
  { name: 'KVG Ayurveda Medical College & Hospital', category: 'Other Clinics', location: 'Ambatedka, Kurunjibhag, Sullia 574239', contact: '08257 233608 / 233208 / 233808', hours: 'Exact clinic hours not verified; hospital states services are available round the clock.', sources: [{ label: 'Official contact', url: 'https://kvgamch.org/contact-us/' }, { label: 'Hospital services', url: 'https://kvgamch.org/services/' }] },
  { name: 'Shree Clinic', category: 'Other Clinics', location: 'Mangalore–Mysore Highway, Sullia 574239', contact: '09449 373275', hours: 'Not verified; call to confirm.', sources: [{ label: 'Local listing', url: 'https://www.onefivenine.com/india/Listing/Locality/hospitals/Dakshin-Kannad/Sulya/Mangalore-_1a-Mysore-_1a-Bangalore-Highway-Dakshina-Ka' }] },
  { name: 'Krishna Clinic', category: 'Other Clinics', location: 'SH 88, Sullia 574239', contact: '08257 234256', hours: 'Not verified; call to confirm.', sources: [{ label: 'Local listing', url: 'https://www.onefivenine.com/india/Listing/Locality/hospitals/Dakshin-Kannad/Sulya/Mangalore-Mysore-Highway' }] }
];
const fallbackQueueHospitals = [
  { key: 'taluk-government-hospital', name: 'Taluk Government Hospital, Sullia', category: 'General Hospitals', departments: ['General Medicine', 'Eye Care', 'Skin / Dermatology', 'Dental Care', 'Pediatrics', 'Orthopedics', "Women's Health", 'ENT', 'Cardiology', 'General Surgery', 'Other / Not Listed'] },
  { key: 'kvg-medical-college', name: 'K.V.G. Medical College & Hospital', category: 'General Hospitals', departments: ['General Medicine', 'Eye Care', 'Skin / Dermatology', 'Dental Care', 'Pediatrics', 'Orthopedics', "Women's Health", 'ENT', 'Cardiology', 'General Surgery', 'Other / Not Listed'] },
  { key: 'jyothi-hospital', name: 'Jyothi Hospital, Sullia', category: 'General Hospitals', departments: ['General Medicine', 'Eye Care', 'Skin / Dermatology', 'Dental Care', 'Pediatrics', 'Orthopedics', "Women's Health", 'ENT', 'Cardiology', 'General Surgery', 'Other / Not Listed'] },
  { key: 'svm-hospital', name: 'S.V.M. Hospital', category: 'General Hospitals', departments: ['General Medicine', 'Eye Care', 'Skin / Dermatology', 'Dental Care', 'Pediatrics', 'Orthopedics', "Women's Health", 'ENT', 'Cardiology', 'General Surgery', 'Other / Not Listed'] },
  { key: 'kvg-dental-college', name: 'KVG Dental College & Hospital', category: 'Dental Clinics', departments: ['Dental Care', 'Other / Not Listed'] },
  { key: 'kvg-implant-centre', name: 'KVG Implant Centre', category: 'Dental Clinics', departments: ['Dental Care', 'Other / Not Listed'] },
  { key: 'soonthodu-dental-care', name: 'Soonthodu Dental Care', category: 'Dental Clinics', departments: ['Dental Care', 'Other / Not Listed'] },
  { key: 'shilpas-dental-care', name: 'Shilpa’s Dental Care', category: 'Dental Clinics', departments: ['Dental Care', 'Other / Not Listed'] },
  { key: 'siri-dental-clinic', name: 'Siri Dental Clinic', category: 'Dental Clinics', departments: ['Dental Care', 'Other / Not Listed'] },
  { key: 'prasad-netralaya', name: 'Prasad Netralaya – Sullia', category: 'Eye Clinics', departments: ['Eye Care', 'Other / Not Listed'] },
  { key: 'maithri-pediatric-clinic', name: 'Maithri Pediatric Clinic', category: "Pediatric/Children's Clinics", departments: ['Pediatrics', 'Other / Not Listed'] },
  { key: 'kvg-ayurveda-hospital', name: 'KVG Ayurveda Medical College & Hospital', category: 'Other Clinics', departments: ['Ayurveda', 'General Medicine', 'Other / Not Listed'] },
  { key: 'shree-clinic', name: 'Shree Clinic', category: 'Other Clinics', departments: ['General Medicine', 'Skin / Dermatology', 'Other / Not Listed'] },
  { key: 'krishna-clinic', name: 'Krishna Clinic', category: 'Other Clinics', departments: ['General Medicine', 'Skin / Dermatology', 'Other / Not Listed'] }
];
let state = { ...defaultState, patients: [] };
let queueReady = false;
let queueLoadError = '';
let registrationPending = false;
let queueHospitals = [];
let activeQueueKey = LEGACY_QUEUE_KEY;
let adminUser = null;
let localAdminMode = false;
let lastStatusLookup = null;
let pendingRegistration = null;

function isLocalDevelopmentHost() {
  return ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
}

async function initializeAdminAuth() {
  const message = document.getElementById('adminAuthMessage');
  try {
    const mode = await apiRequest('/api/auth/mode');
    if (!mode.authenticationRequired && isLocalDevelopmentHost()) {
      localAdminMode = true;
      adminUser = { email: 'Local development' };
      document.getElementById('adminSignIn').classList.add('hidden');
      document.getElementById('adminSignedIn').classList.remove('hidden');
      document.getElementById('adminDashboard').classList.remove('hidden');
      document.getElementById('adminEmailLabel').textContent = 'Local development (authentication disabled)';
      document.getElementById('adminLogoutButton').classList.add('hidden');
      message.textContent = 'Local-only mode. Admin actions are not authenticated; never expose this server to the internet.';
      await refreshQueue(activeQueueKey);
      return;
    }

    const session = await apiRequest('/api/auth/session');
    showAdminDashboard(session.user);
    await refreshQueue(activeQueueKey);
    await refreshSupportInbox();
  } catch (error) {
    if (error.status === 401) {
      showAdminSignIn('');
    } else {
      console.error('Administrator session could not be loaded:', error);
      showAdminSignIn('Administrator sign-in is temporarily unavailable.');
    }
  }
}

function showAdminSignIn(message = '') {
  adminUser = null;
  localAdminMode = false;
  document.getElementById('adminSignIn').classList.remove('hidden');
  document.getElementById('adminSignedIn').classList.add('hidden');
  document.getElementById('adminDashboard').classList.add('hidden');
  document.getElementById('adminAuthMessage').textContent = message;
  state.patients = [];
  document.getElementById('patientTableBody').innerHTML = '<tr><td colspan="5" class="table-empty">Sign in to load queue details.</td></tr>';
  document.getElementById('supportTableBody').innerHTML = '<tr><td colspan="5" class="table-empty">Sign in to load support requests.</td></tr>';
  updateOverview();
}

function showAdminDashboard(user) {
  adminUser = user;
  document.getElementById('adminSignIn').classList.add('hidden');
  document.getElementById('adminSignedIn').classList.remove('hidden');
  document.getElementById('adminDashboard').classList.remove('hidden');
  document.getElementById('adminEmailLabel').textContent = user.email || 'Administrator';
  document.getElementById('adminAuthMessage').textContent = '';
}

async function handleAdminLogin(event) {
  event.preventDefault();
  const form = event.target;
  const submitButton = form.querySelector('button[type="submit"]');
  submitButton.disabled = true;
  document.getElementById('adminAuthMessage').textContent = 'Signing in…';
  try {
    const result = await apiRequest('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: document.getElementById('adminEmail').value.trim(),
        password: document.getElementById('adminPassword').value
      })
    });
    document.getElementById('adminPassword').value = '';
    showAdminDashboard(result.user);
    await refreshQueue(activeQueueKey);
    await refreshSupportInbox();
  } catch (error) {
    console.error('Administrator sign-in failed:', error);
    document.getElementById('adminAuthMessage').textContent = error.message;
  } finally {
    submitButton.disabled = false;
    document.getElementById('adminPassword').value = '';
  }
}

async function handleAdminLogout() {
  if (localAdminMode) {
    showAdminSignIn('Local demo mode does not have a sign-in session.');
    return;
  }
  await apiRequest('/api/auth/logout', { method: 'POST' });
  showAdminSignIn('You have signed out.');
}

function getQueueHospital(key = activeQueueKey) {
  return queueHospitals.find((hospital) => hospital.key === key);
}

function queueUrl(path, hospitalKey = activeQueueKey) {
  const separator = path.includes('?') ? '&' : '?';
  return `${path}${separator}hospitalKey=${encodeURIComponent(hospitalKey)}`;
}

async function apiRequest(path, options) {
  let response;
  try {
    const headers = new Headers(options?.headers || {});
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers, credentials: 'same-origin' });
  } catch (error) {
    throw new Error('Cannot connect to the backend. Make sure the website server is running.', { cause: error });
  }

  let responseText;
  try {
    responseText = await response.text();
  } catch (error) {
    throw new Error(`The backend response for ${path} could not be read.`, { cause: error });
  }

  let result;
  try {
    result = JSON.parse(responseText);
  } catch (error) {
    const contentType = response.headers.get('content-type') || 'unknown content type';
    const message = /text\/html/i.test(contentType)
      ? `The app host returned a web page instead of API JSON for ${path}. Check that /api/** is routed to the backend.`
      : `The backend returned an invalid JSON response for ${path} (HTTP ${response.status}, ${contentType}).`;
    const responseError = new Error(message, { cause: error });
    responseError.status = response.status;
    throw responseError;
  }

  if (!result || typeof result !== 'object' || Array.isArray(result)) {
    const error = new Error(`The backend returned an invalid JSON response for ${path}.`);
    error.status = response.status;
    throw error;
  }
  if (!response.ok || !result.success) {
    if (response.status === 401 && adminUser && !localAdminMode) {
      showAdminSignIn('Your administrator session has expired. Please sign in again.');
    }
    const error = new Error(result.message || 'The request could not be completed.');
    error.status = response.status;
    throw error;
  }

  return result;
}

function formatToken(token) {
  const number = Number.parseInt(String(token).replace(/\D/g, ''), 10);
  return Number.isInteger(number) && number > 0 ? `T-${String(number).padStart(3, '0')}` : '--';
}

function getWaitingPatients() {
  return state.patients.filter((patient) => patient.status.toLowerCase() === 'waiting');
}

function getAverageWait() {
  return state.estimatedWaitMinutes;
}

function getRemainingTokens() {
  return Math.max(0, state.maxTokens - state.registeredCount);
}

function showView(viewId, targetId) {
  document.querySelectorAll('.view').forEach((view) => view.classList.toggle('active-view', view.id === viewId));
  document.querySelectorAll('[data-view]').forEach((button) => button.classList.toggle('active', button.dataset.view === viewId));
  if (targetId) {
    requestAnimationFrame(() => document.getElementById(targetId)?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  } else {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
}

function updateOverview() {
  const waiting = state.waitingCount;
  const current = formatToken(state.servingToken);
  const activeHospital = getQueueHospital();
  const registrationHospital = document.getElementById('registrationHospital');
  document.getElementById('homeCurrentToken').textContent = current;
  document.getElementById('homeQueueHospital').textContent = activeHospital?.name || 'Legacy / unassigned';
  document.getElementById('homeWaitingCount').textContent = waiting;
  document.getElementById('homeRegisteredCount').textContent = state.registeredCount;
  document.getElementById('homeNextToken').textContent = formatToken(state.nextToken);
  document.getElementById('homeAvgWait').textContent = getAverageWait() === null ? '--' : `${getAverageWait()} min`;
  const activeAvailability = getHospitalAvailability(activeHospital);
  document.getElementById('homeHospitalHours').textContent = activeAvailability.hours;
  document.getElementById('homeDoctorAvailability').textContent = activeAvailability.doctors;
  document.getElementById('adminTotal').textContent = state.registeredCount;
  document.getElementById('adminCurrent').textContent = formatToken(state.servingToken);
  document.getElementById('adminNext').textContent = formatToken(state.nextToken);
  document.getElementById('adminWaiting').textContent = waiting;
  document.getElementById('adminCompleted').textContent = state.completedCount;
  document.getElementById('adminCancelled').textContent = state.cancelledCount;
  document.getElementById('adminWait').textContent = getAverageWait() === null ? 'Not available' : `${getAverageWait()} min`;
  document.getElementById('queueStatusBadge').textContent = waiting ? `${waiting} waiting` : 'Queue empty';
  const selectedRegistrationHospital = getQueueHospital(registrationHospital.value);
  const hasRegistrationHospital = Boolean(registrationHospital.value);
  const registrationQueueReady = hasRegistrationHospital &&
    queueReady &&
    Boolean(selectedRegistrationHospital) &&
    selectedRegistrationHospital.scheduleStatus !== 'closed';
  document.getElementById('currentPatientCount').textContent = registrationQueueReady ? state.registeredCount : '--';
  document.getElementById('maxTokenCount').textContent = registrationQueueReady ? state.maxTokens : '--';
  document.getElementById('remainingTokenCount').textContent = registrationQueueReady ? getRemainingTokens() : '--';
  document.getElementById('adminRegisteredCount').textContent = state.registeredCount;
  document.getElementById('adminMaxTokenCount').textContent = state.maxTokens;
  document.getElementById('adminRemainingTokenCount').textContent = getRemainingTokens();
  const availabilityForm = document.getElementById('availabilityForm');
  const doctorForm = document.getElementById('doctorForm');
  const canEditAvailability = Boolean(activeHospital);
  availabilityForm.querySelectorAll('input, select, button').forEach((control) => {
    control.disabled = !canEditAvailability;
  });
  doctorForm.querySelectorAll('input, select, button').forEach((control) => {
    control.disabled = !canEditAvailability;
  });
  const limitInput = document.getElementById('maxTokenInput');
  if (document.activeElement !== limitInput) {
    limitInput.value = state.maxTokens;
  }
  document.getElementById('registrationLimitMessage').classList.toggle('hidden', !registrationQueueReady || getRemainingTokens() > 0);
  document.querySelector('#registrationForm button[type="submit"]').disabled =
    !registrationQueueReady || registrationPending || getRemainingTokens() === 0;
  const registrationMessage = document.getElementById('registrationButtonMessage');
  if (!hasRegistrationHospital) {
    registrationMessage.textContent = 'Choose a hospital to load its queue and continue.';
  } else if (!selectedRegistrationHospital) {
    registrationMessage.textContent = 'The selected facility could not be loaded.';
  } else if (selectedRegistrationHospital.scheduleStatus === 'closed') {
    registrationMessage.textContent = `This facility is closed. ${selectedRegistrationHospital.nextOpeningAt ? `Next opening: ${formatIndiaDateTime(selectedRegistrationHospital.nextOpeningAt)}.` : 'Check its working days and hours.'}`;
  } else if (!queueReady) {
    registrationMessage.textContent = queueLoadError
      ? `The selected queue could not be loaded: ${queueLoadError}`
      : 'Loading the selected queue…';
  } else if (selectedRegistrationHospital.scheduleStatus === 'unconfigured') {
    registrationMessage.textContent = 'Facility hours are not configured. Confirm it is open before registering; wait estimates need staff schedules.';
  } else if (registrationPending) {
    registrationMessage.textContent = 'Registering your token…';
  } else if (getRemainingTokens() === 0) {
    registrationMessage.textContent = 'This hospital has reached its token limit.';
  } else {
    registrationMessage.textContent = 'Queue ready. Complete the form to register.';
  }
  renderPatientTable();
  renderDoctorList();
}

function syncHospitalScheduleForm() {
  const activeHospital = getQueueHospital();
  document.getElementById('openingTime').value = activeHospital?.openingTime || '';
  document.getElementById('closingTime').value = activeHospital?.closingTime || '';
  document.querySelectorAll('input[name="hospitalWorkingDay"]').forEach((input) => {
    input.checked = (activeHospital?.workingDays || []).includes(Number(input.value));
  });
}

function getHospitalAvailability(hospital) {
  if (!hospital || hospital.scheduleStatus === 'unconfigured') {
    return { hours: 'Hours not configured', status: 'unconfigured', doctors: 'Doctor schedule not configured' };
  }
  const workingDays = (hospital.workingDays || []).map((day) => weekdayNames[day]).join(', ');
  const schedule = `${formatClockTime(hospital.openingTime)} – ${formatClockTime(hospital.closingTime)}`;
  const nextOpening = hospital.nextOpeningAt ? ` · Next opening ${formatIndiaDateTime(hospital.nextOpeningAt)}` : '';
  const doctors = Array.isArray(hospital.doctors) && hospital.doctors.length
    ? `${hospital.doctors.filter((doctor) => doctor.available).length} of ${hospital.doctors.length} available`
    : hospital.doctorStatus === 'available' ? 'Staff-reported available; doctor profiles not configured' : 'Doctor schedule not configured';
  return {
    hours: `${schedule} · ${hospital.isOpen ? 'OPEN' : 'CLOSED'} · ${workingDays}${nextOpening}`,
    status: hospital.isOpen ? 'open' : 'closed',
    doctors
  };
}

function formatClockTime(value) {
  if (typeof value !== 'string' || !/^[0-2][0-9]:[0-5][0-9]$/.test(value)) {
    return 'Not set';
  }
  const [hour, minute] = value.split(':').map(Number);
  const suffix = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 || 12;
  return `${displayHour}:${String(minute).padStart(2, '0')} ${suffix}`;
}

function updateCurrentDateTime() {
  const now = new Date();
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: queueTimeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(now);
  const part = (type) => dateParts.find((item) => item.type === type).value;
  document.getElementById('todayDate').textContent = `${part('day')}-${part('month')}-${part('year')} · ${new Intl.DateTimeFormat('en-IN', {
    timeZone: queueTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true
  }).format(now)}`;
}

function parseApiTimestamp(value) {
  if (!value) {
    return null;
  }
  const text = String(value);
  const normalized = /(?:Z|[+-][0-9]{2}(?::?[0-9]{2})?)$/i.test(text)
    ? text
    : `${text.replace(' ', 'T')}Z`;
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatIndiaDateTime(value, includeSeconds = false) {
  const date = parseApiTimestamp(value);
  if (!date) {
    return 'Not available';
  }
  const dateParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: queueTimeZone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).formatToParts(date);
  const part = (type) => dateParts.find((item) => item.type === type).value;
  const time = new Intl.DateTimeFormat('en-IN', {
    timeZone: queueTimeZone,
    hour: '2-digit',
    minute: '2-digit',
    ...(includeSeconds ? { second: '2-digit' } : {}),
    hour12: true
  }).format(date);
  return `${part('day')}-${part('month')}-${part('year')} ${time}`;
}

function renderPatientTable() {
  const tableBody = document.getElementById('patientTableBody');
  if (!state.patients.length) {
    tableBody.innerHTML = '<tr><td colspan="6" class="table-empty">No patients registered in this queue yet.</td></tr>';
    return;
  }
  tableBody.innerHTML = state.patients.map((patient) => {
    const status = patient.status;
    const actions = status === 'Waiting'
      ? `<button class="button button-danger" type="button" data-token-action="cancel" data-token-id="${escapeHtml(patient.tokenId)}">Cancel</button>`
      : status === 'Serving'
        ? `<button class="button button-secondary" type="button" data-token-action="complete" data-token-id="${escapeHtml(patient.tokenId)}">Complete</button>`
        : '—';
    const doctor = patient.doctorName ? `<br><span class="patient-status">Dr. ${escapeHtml(patient.doctorName)}</span>` : '';
    return `<tr><td>${formatToken(patient.token)}</td><td>${escapeHtml(patient.name)}<br><span class="patient-status">Age ${escapeHtml(patient.age)} · ${escapeHtml(patient.gender)}</span></td><td>${escapeHtml(patient.department)}${doctor}</td><td>${escapeHtml(patient.problem)}</td><td><span class="patient-status ${status.toLowerCase()}">${escapeHtml(status)}</span></td><td>${actions}</td></tr>`;
  }).join('');
}

// Keep patient-entered text safe when it is placed into the admin table.
function escapeHtml(value) {
  return String(value).replace(/[&<>'"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#039;', '"': '&quot;' }[character]));
}

function createRegistrationKey() {
  if (window.crypto?.randomUUID) {
    return window.crypto.randomUUID();
  }
  const bytes = new Uint8Array(16);
  window.crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

async function handleRegistration(event) {
  event.preventDefault();

  const form = event.target;
  const nameInput = document.getElementById('patientName');
  const ageInput = document.getElementById('patientAge');
  const phoneInput = document.getElementById('patientPhone');
  const hospitalSelect = document.getElementById('registrationHospital');
  const hospitalKey = hospitalSelect.value;
  const submitButton = form.querySelector('button[type="submit"]');
  const result = document.getElementById('registrationResult');
  const name = nameInput.value.trim();
  const ageText = ageInput.value.trim();
  const phone = phoneInput.value.trim();

  nameInput.setCustomValidity('');
  ageInput.setCustomValidity('');
  phoneInput.setCustomValidity('');

  if (!/^[\p{L} ]+$/u.test(name)) {
    nameInput.setCustomValidity('Enter a patient name using letters and spaces only.');
  }
  if (!/^[0-9]+$/.test(ageText) || Number(ageText) < 1 || Number(ageText) > 120) {
    ageInput.setCustomValidity('Enter a valid age from 1 to 120 using numbers only.');
  }
  if (!/^[0-9]{10}$/.test(phone)) {
    phoneInput.setCustomValidity('Enter a phone number containing exactly 10 digits.');
  }
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const selectedHospital = getQueueHospital(hospitalKey);
  if (!selectedHospital || selectedHospital.scheduleStatus === 'closed') {
    result.textContent = selectedHospital?.scheduleStatus === 'closed'
      ? `This facility is closed. ${selectedHospital.nextOpeningAt ? `Next opening: ${formatIndiaDateTime(selectedHospital.nextOpeningAt)}.` : ''}`
      : 'The selected facility could not be loaded.';
    result.classList.remove('hidden');
    return;
  }
  if (!queueReady) {
    result.textContent = 'Queue data is unavailable. Please try again when the server is connected.';
    result.classList.remove('hidden');
    return;
  }
  if (getRemainingTokens() === 0) {
    document.getElementById('registrationLimitMessage').classList.remove('hidden');
    return;
  }

  const formData = new FormData(form);
  const patientData = {
    patientName: name,
    patientAge: Number(ageText),
    patientGender: formData.get('patientGender'),
    patientPhone: phone,
    healthProblem: formData.get('healthProblem').trim(),
    department: formData.get('department'),
    hospitalKey
  };
  const fingerprint = JSON.stringify(patientData);
  if (!pendingRegistration || pendingRegistration.fingerprint !== fingerprint) {
    pendingRegistration = { key: createRegistrationKey(), fingerprint };
  }
  patientData.registrationKey = pendingRegistration.key;
  registrationPending = true;
  submitButton.disabled = true;

  try {
    const registration = await apiRequest('/api/registrations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patientData)
    });
    const token = Number.parseInt(registration.token.tokenNumber, 10);
    const patient = {
      id: registration.patientId,
      tokenId: registration.token.id,
      token,
      name,
      age: patientData.patientAge,
      gender: patientData.patientGender,
      phone,
      problem: patientData.healthProblem,
      department: patientData.department,
      hospitalKey,
      registeredAt: registration.token.registeredAt,
      status: registration.token.status,
      doctorName: registration.token.doctor?.doctor_name || ''
    };

    if (!Number.isInteger(token) || token < 1) {
      throw new Error('The server returned an invalid token after registration.');
    }

    pendingRegistration = null;
    state.maxTokens = registration.maxTokens;
    state.registeredCount = registration.registeredCount;
    state.currentToken = Number(registration.currentToken || 0);
    state.servingToken = Number(registration.currentToken || 0);
    state.waitingCount = Number.isInteger(Number(registration.waitingCount))
      ? Number(registration.waitingCount)
      : state.waitingCount + (registration.idempotent ? 0 : 1);
    state.estimatedWaitMinutes = registration.token.estimatedWaitMinutes ?? null;
    updateOverview();
    const estimatedWait = registration.token.estimatedWaitMinutes;
    const doctor = registration.token.doctor;
    const consultationTime = registration.token.estimatedConsultationStartAt;
    result.innerHTML = `
      <span class="success-message">Registration successful!</span>
      <span class="token-number">${escapeHtml(formatToken(token))}</span>
      <p>Patient: ${escapeHtml(name)} · Queue: ${escapeHtml(registration.token.hospitalName)} · Department: ${escapeHtml(patientData.department)}.</p>
      <p>Generated: ${escapeHtml(formatIndiaDateTime(registration.token.registeredAt, true))}</p>
      <p>Currently serving: ${escapeHtml(formatToken(registration.currentToken))} · Patients ahead: ${escapeHtml(registration.token.peopleAhead ?? '--')}</p>
      ${selectedHospital.scheduleStatus === 'unconfigured' ? '<p>Facility hours are not configured; please confirm it is open. Waiting estimates are unavailable until staff configure schedules.</p>' : ''}
      <p>Doctor: ${doctor ? `Dr. ${escapeHtml(doctor.doctor_name)} · ${escapeHtml(doctor.specialization)}` : 'Doctor schedule not configured'}</p>
      <p>Estimated wait: ${estimatedWait === null ? 'Not available until doctor schedules are configured.' : `about ${escapeHtml(estimatedWait)} min`}</p>
      <p>Estimated consultation start: ${consultationTime ? escapeHtml(formatIndiaDateTime(consultationTime)) : 'Not available until doctor schedules are configured.'}</p>
    `;
    result.classList.remove('hidden');
    document.getElementById('statusHospital').value = hospitalKey;
    document.getElementById('statusToken').value = String(token);
    lastStatusLookup = { hospitalKey, tokenNumber: token };
    form.reset();
    hospitalSelect.value = hospitalKey;
    updateRegistrationDepartments();
    nameInput.setCustomValidity('');
    ageInput.setCustomValidity('');
    phoneInput.setCustomValidity('');

    refreshQueue(hospitalKey).catch((error) => {
      console.error('Could not refresh queue after registration:', error);
      document.getElementById('adminMessage').textContent = 'Registration saved, but queue totals could not be refreshed.';
      document.getElementById('adminMessage').classList.add('error');
    });
  } catch (error) {
    console.error('Registration error:', error);
    result.innerHTML = `<span class="error-message">Registration failed.</span><p>${escapeHtml(error.message)}</p>`;
    result.classList.remove('hidden');
    if (error.message.includes("queue is full")) {
      try {
        await refreshQueue(hospitalKey);
      } catch (refreshError) {
        console.error('Could not refresh a full queue:', refreshError);
      }
    }
  } finally {
    registrationPending = false;
    updateOverview();
  }
}

async function handleSupportSubmission(event) {
  event.preventDefault();
  const form = event.target;
  const nameInput = document.getElementById('supportName');
  const phoneInput = document.getElementById('supportPhone');
  const otherInput = document.getElementById('supportOther');
  const result = document.getElementById('supportResult');
  const submitButton = form.querySelector('button[type="submit"]');
  nameInput.setCustomValidity('');
  phoneInput.setCustomValidity('');
  otherInput.setCustomValidity('');
  if (!/^[\p{L} ]+$/u.test(nameInput.value.trim())) {
    nameInput.setCustomValidity('Enter a name using letters and spaces only.');
  }
  if (!/^[0-9]{10}$/.test(phoneInput.value.trim())) {
    phoneInput.setCustomValidity('Enter a phone number containing exactly 10 digits.');
  }
  if (document.getElementById('supportIssue').value === 'Other' && !otherInput.value.trim()) {
    otherInput.setCustomValidity('Describe the issue.');
  }
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }

  const formData = new FormData(form);
  const selectedIssue = formData.get('supportIssue');
  const issueType = selectedIssue === 'Other'
    ? `Other: ${formData.get('supportOther').trim()}`
    : selectedIssue;

  submitButton.disabled = true;
  try {
    const response = await apiRequest('/api/support', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        issueType,
        message: formData.get('supportMessage').trim()
      })
    });
    result.textContent = response.message;
    result.classList.remove('hidden');
    form.reset();
    nameInput.setCustomValidity('');
    phoneInput.setCustomValidity('');
    updateSupportOtherField();
    if (adminUser) {
      try {
        await refreshSupportInbox();
      } catch (error) {
        console.error('Support request was saved, but the inbox could not be refreshed:', error);
        document.getElementById('adminAuthMessage').textContent = 'The request was saved, but the staff inbox refresh failed.';
      }
    }
  } catch (error) {
    console.error('Support request error:', error);
    result.textContent = error.message;
    result.classList.remove('hidden');
  } finally {
    submitButton.disabled = false;
  }
}

function updateSupportOtherField() {
  const isOther = document.getElementById('supportIssue').value === 'Other';
  const otherWrap = document.getElementById('supportOtherWrap');
  const otherInput = document.getElementById('supportOther');
  otherWrap.classList.toggle('hidden', !isOther);
  otherInput.required = isOther;
}

async function handleStatusLookup(event) {
  event.preventDefault();
  const tokenInput = document.getElementById('statusToken');
  const tokenNumber = Number(tokenInput.value);
  const hospitalKey = document.getElementById('statusHospital').value;
  const result = document.getElementById('statusResult');

  if (!Number.isInteger(tokenNumber) || tokenNumber < 1) {
    tokenInput.setCustomValidity('Enter a valid token number.');
    tokenInput.reportValidity();
    return;
  }

  tokenInput.setCustomValidity('');
  lastStatusLookup = { hospitalKey, tokenNumber };
  await refreshTokenStatus(lastStatusLookup, true);
}

async function refreshTokenStatus({ hospitalKey, tokenNumber }, showLoading = false) {
  const result = document.getElementById('statusResult');
  if (showLoading) {
    result.textContent = 'Checking queue status...';
  }

  try {
    const data = await apiRequest(queueUrl(`/api/tokens/${encodeURIComponent(String(tokenNumber))}`, hospitalKey));
    const token = data.token;
    const peopleAhead = Number(data.peopleAhead);
    const status = String(token.status).toLowerCase();
    const isServed = status === 'served';
    const isCancelled = status === 'cancelled';
    const doctor = token.doctor || (token.doctor_name ? {
      doctor_name: token.doctor_name,
      specialization: token.doctor_specialization
    } : null);
    result.innerHTML = `
      <div class="status-head">
        <h3>Token ${escapeHtml(formatToken(token.token_number))}</h3>
        <span class="status-pill ${escapeHtml(status)}">${escapeHtml(token.status)}</span>
      </div>
      <div class="status-grid">
        <div class="status-box"><span>Your token</span><strong>${escapeHtml(formatToken(token.token_number))}</strong></div>
        <div class="status-box"><span>Department</span><strong>${escapeHtml(token.department)}</strong></div>
      </div>
      <p class="status-summary">Hospital: ${escapeHtml(getQueueHospital(hospitalKey)?.name || 'Legacy / unassigned registrations')}</p>
      <p class="status-summary">Generated: ${escapeHtml(formatIndiaDateTime(token.registeredAt || token.created_at, true))}</p>
      <p class="status-summary">Currently serving: ${escapeHtml(formatToken(data.currentlyServingToken))}</p>
      <p class="status-summary">${isCancelled ? 'This token was cancelled.' : isServed ? 'This consultation is complete.' : `Patients ahead: ${Number.isFinite(peopleAhead) ? peopleAhead : '--'}.`}</p>
      <p class="status-summary">Doctor: ${doctor ? `Dr. ${escapeHtml(doctor.doctor_name)} · ${escapeHtml(doctor.specialization || 'Specialization not listed')}` : 'Doctor schedule not configured.'}</p>
      <p class="status-summary">${isCancelled || isServed ? '' : token.estimatedWaitMinutes === null ? 'Estimated wait unavailable until a doctor schedule is configured.' : `Estimated wait: ${escapeHtml(token.estimatedWaitMinutes)} min.`}</p>
      <p class="status-summary">${token.estimatedConsultationStartAt ? `Estimated consultation start: ${escapeHtml(formatIndiaDateTime(token.estimatedConsultationStartAt))}.` : 'Estimated consultation time unavailable.'}</p>
      <p class="status-summary">${token.estimatedConsultationEndAt ? `Estimated consultation end: ${escapeHtml(formatIndiaDateTime(token.estimatedConsultationEndAt))}.` : ''}</p>
    `;
  } catch (error) {
    result.textContent = error.message;
    if (error.status === 404) {
      lastStatusLookup = null;
    }
  }
}

function renderFacilities(listings = facilities) {
  const facilityGroups = document.getElementById('facilityGroups');
  facilityGroups.innerHTML = facilityCategories.map((category, index) => {
    const categoryFacilities = listings.filter((facility) => facility.category === category);
    const cards = categoryFacilities.length ? categoryFacilities.map((facility) => {
      const sources = (facility.sources || []).map((source) => `<a href="${escapeHtml(source.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(source.label)}</a>`).join(' · ');
      const scheduleLabel = category === 'Emergency Hospitals' ? 'Emergency availability' : 'Opening hours';
      const schedule = category === 'Emergency Hospitals' ? facility.availability : facility.hours;
      const hospitalKey = facilityQueueKeys.get(facility.name);
      const hospital = queueHospitals.find((item) => item.key === hospitalKey);
      const availability = hospital ? getHospitalAvailability(hospital) : null;
      const doctorCards = hospital?.doctors?.length
        ? hospital.doctors.map((doctor) => {
            const days = (doctor.workingDays || []).map((day) => weekdayNames[day]).join(', ');
            const nextAvailable = doctor.available
              ? 'Available now'
              : doctor.nextAvailableAt ? `Next scheduled time: ${formatIndiaDateTime(doctor.nextAvailableAt)}` : 'Next available time not configured';
            return `<p><strong>Doctor</strong>Dr. ${escapeHtml(doctor.doctor_name)} · ${escapeHtml(doctor.specialization)} · ${escapeHtml(doctor.availabilityLabel)} · ${escapeHtml(formatClockTime(doctor.opening_time))}–${escapeHtml(formatClockTime(doctor.closing_time))} · ${escapeHtml(days)} · ${escapeHtml(nextAvailable)}</p>`;
          }).join('')
        : '<p><strong>Doctor availability</strong>Doctor schedule not configured; call the facility to confirm.</p>';
      const statusBadge = availability
        ? `<span class="facility-status ${availability.status}">${availability.status === 'open' ? 'OPEN' : availability.status === 'closed' ? 'CLOSED' : 'HOURS NOT CONFIGURED'}</span>`
        : '';
      return `<article class="facility-card"><span class="facility-demo-label">Sullia directory</span><h4>${escapeHtml(facility.name)}</h4>${statusBadge}<p><strong>Type</strong>${escapeHtml(facility.category)}</p><p><strong>Location</strong>${escapeHtml(facility.location || 'Not provided')}</p><p><strong>Contact</strong>${escapeHtml(facility.contact || 'Not provided')}</p><p><strong>${scheduleLabel}</strong>${escapeHtml(schedule || 'Not listed; call to confirm.')}</p>${availability ? `<p><strong>Current hours</strong>${escapeHtml(availability.hours)}</p><p><strong>Working days</strong>${escapeHtml((hospital.workingDays || []).map((day) => weekdayNames[day]).join(', ') || 'Not configured')}</p>${doctorCards}` : ''}${sources ? `<p class="facility-sources"><strong>Source</strong><span>${sources}</span></p>` : ''}</article>`;
    }).join('') : `<p class="facility-empty">${category === 'Emergency Hospitals' ? 'No emergency-designated hospital listing was included. For an emergency in India, call 112.' : category === 'Orthopedics' ? 'No dedicated pediatric orthopaedic clinic listing was verified.' : 'No listings available in this category.'}</p>`;
    const sectionId = category === 'Emergency Hospitals' ? 'facility-category-emergency' : `facility-category-${index}`;
    const categoryNote = category === 'Orthopedics' && categoryFacilities.length ? '<p class="facility-empty">No dedicated pediatric orthopaedic clinic listing was verified.</p>' : '';
    return `<section class="facility-group" id="${sectionId}"><h3>${escapeHtml(category)}</h3><div class="facility-grid">${cards}</div>${categoryNote}</section>`;
  }).join('');
}

async function refreshHospitalAvailability() {
  const result = await apiRequest('/api/queue/hospitals');
  if (!Array.isArray(result.hospitals)) {
    throw new Error('The backend returned an invalid hospital availability list.');
  }
  const updatedHospitals = new Map(result.hospitals.map((hospital) => [hospital.key, hospital]));
  queueHospitals = queueHospitals.map((hospital) => ({
    ...hospital,
    ...(updatedHospitals.get(hospital.key) || {})
  }));
  updateOverview();
  renderFacilities();
}

function renderDoctorList() {
  const list = document.getElementById('doctorList');
  if (!list) {
    return;
  }
  const hospital = getQueueHospital();
  if (!hospital) {
    list.innerHTML = '<p class="facility-empty">Select a hospital to manage its doctor schedules.</p>';
    return;
  }
  if (!hospital.doctors?.length) {
    list.innerHTML = '<p class="facility-empty">No doctor profiles are configured for this facility.</p>';
    return;
  }
  list.innerHTML = hospital.doctors.map((doctor) => {
    const days = (doctor.workingDays || []).map((day) => weekdayNames[day]).join(', ');
    const nextAvailable = doctor.available
      ? 'Available now'
      : doctor.nextAvailableAt ? `Next scheduled time ${formatIndiaDateTime(doctor.nextAvailableAt)}` : 'Next available time not configured';
    return `<article class="doctor-card"><div><strong>Dr. ${escapeHtml(doctor.doctor_name)} · ${escapeHtml(doctor.specialization)}</strong><span>${escapeHtml(doctor.availabilityLabel)} · ${escapeHtml(formatClockTime(doctor.opening_time))}–${escapeHtml(formatClockTime(doctor.closing_time))} · ${escapeHtml(days)} · ${escapeHtml(doctor.consultation_minutes)} min/consult · ${escapeHtml(nextAvailable)}</span></div><div class="doctor-card-actions"><button class="button button-secondary" type="button" data-doctor-action="edit" data-doctor-id="${escapeHtml(doctor.id)}">Edit</button><button class="button button-danger" type="button" data-doctor-action="remove" data-doctor-id="${escapeHtml(doctor.id)}">Remove</button></div></article>`;
  }).join('');
}

function resetDoctorForm() {
  const form = document.getElementById('doctorForm');
  form.reset();
  document.getElementById('doctorId').value = '';
  document.querySelectorAll('input[name="doctorWorkingDay"]').forEach((input) => { input.checked = false; });
  form.querySelector('button[type="submit"]').textContent = 'Save doctor';
}

function editDoctor(doctorId) {
  const doctor = getQueueHospital()?.doctors?.find((item) => String(item.id) === String(doctorId));
  if (!doctor) {
    return;
  }
  document.getElementById('doctorId').value = doctor.id;
  document.getElementById('doctorName').value = doctor.doctor_name;
  document.getElementById('doctorSpecialization').value = doctor.specialization;
  document.getElementById('doctorAvailability').value = doctor.availability_status;
  document.getElementById('doctorDuration').value = doctor.consultation_minutes;
  document.getElementById('doctorOpeningTime').value = doctor.opening_time;
  document.getElementById('doctorClosingTime').value = doctor.closing_time;
  document.querySelectorAll('input[name="doctorWorkingDay"]').forEach((input) => {
    input.checked = (doctor.workingDays || []).includes(Number(input.value));
  });
  document.querySelector('#doctorForm button[type="submit"]').textContent = 'Update doctor';
  document.getElementById('doctorName').focus();
}

async function saveDoctor(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const doctorId = document.getElementById('doctorId').value;
  const workingDays = [...document.querySelectorAll('input[name="doctorWorkingDay"]:checked')]
    .map((input) => Number(input.value));
  if (!workingDays.length) {
    document.getElementById('doctorMessage').textContent = 'Choose at least one working day.';
    document.getElementById('doctorMessage').classList.add('error');
    return;
  }
  const openingTime = document.getElementById('doctorOpeningTime').value;
  const closingTime = document.getElementById('doctorClosingTime').value;
  if (openingTime >= closingTime) {
    document.getElementById('doctorMessage').textContent = 'Doctor closing time must be later than opening time.';
    document.getElementById('doctorMessage').classList.add('error');
    return;
  }
  const body = {
    hospitalKey: activeQueueKey,
    doctorName: document.getElementById('doctorName').value.trim(),
    specialization: document.getElementById('doctorSpecialization').value.trim(),
    availabilityStatus: document.getElementById('doctorAvailability').value,
    openingTime,
    closingTime,
    workingDays,
    consultationMinutes: Number(document.getElementById('doctorDuration').value)
  };
  const message = document.getElementById('doctorMessage');
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await apiRequest(doctorId ? `/api/doctors/${encodeURIComponent(doctorId)}` : '/api/doctors', {
      method: doctorId ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    await refreshHospitalAvailability();
    resetDoctorForm();
    message.textContent = doctorId ? 'Doctor schedule updated.' : 'Doctor schedule added.';
    message.classList.remove('error');
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  } finally {
    button.disabled = activeQueueKey === LEGACY_QUEUE_KEY;
  }
}

async function handleDoctorListClick(event) {
  const button = event.target.closest('[data-doctor-action]');
  if (!button) {
    return;
  }
  const { doctorAction, doctorId } = button.dataset;
  if (doctorAction === 'edit') {
    editDoctor(doctorId);
    return;
  }
  if (!window.confirm('Remove this doctor from the active schedule? Existing consultation records will be retained.')) {
    return;
  }
  const message = document.getElementById('doctorMessage');
  button.disabled = true;
  try {
    await apiRequest(queueUrl(`/api/doctors/${encodeURIComponent(doctorId)}`, activeQueueKey), { method: 'DELETE' });
    await refreshHospitalAvailability();
    message.textContent = 'Doctor schedule removed.';
    message.classList.remove('error');
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  } finally {
    button.disabled = false;
  }
}

async function updatePatientStatus(tokenId, status) {
  const message = document.getElementById('adminMessage');
  try {
    await apiRequest(`/api/tokens/${encodeURIComponent(tokenId)}/status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status })
    });
    await Promise.all([refreshQueue(activeQueueKey), refreshHospitalAvailability()]);
    message.textContent = status === 'Served' ? 'Consultation marked complete.' : 'Token cancelled.';
    message.classList.remove('error');
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
    throw error;
  }
}



async function callNextPatient() {
    const message = document.getElementById('adminMessage');
    try {
        document.getElementById('nextPatientButton').disabled = true;
        const result = await apiRequest('/api/queue/next', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ hospitalKey: activeQueueKey })
        });
        await Promise.all([refreshQueue(activeQueueKey), refreshHospitalAvailability()]);
        message.textContent = result.message;
        message.classList.remove('error');
    } catch (error) {
        message.textContent = error.message;
        message.classList.add('error');
    } finally {
        document.getElementById('nextPatientButton').disabled = false;
    }
}

async function resetQueue() {
  const hospitalName = getQueueHospital()?.name || 'Legacy / unassigned registrations';
  if (state.patients.length && !window.confirm(`Reset the ${hospitalName} queue? Active tokens will be archived, while patient records, token history, doctor schedules, and facility hours are preserved. Other hospital queues will not be changed.`)) {
    return;
  }

  const message = document.getElementById('adminMessage');
  const resetButton = document.getElementById('resetQueueButton');
  resetButton.disabled = true;
  try {
    await apiRequest(queueUrl('/api/queue', activeQueueKey), { method: 'DELETE' });
    await Promise.all([refreshQueue(activeQueueKey), refreshHospitalAvailability()]);
    message.textContent = `${hospitalName} queue reset successfully. Patient records and token history were preserved, and the queue limit is back to 50.`;
    message.classList.remove('error');
  } catch (error) {
    console.error('Queue reset error:', error);
    message.textContent = error.message;
    message.classList.add('error');
  } finally {
    resetButton.disabled = false;
  }
}

async function refreshQueue(hospitalKey = activeQueueKey) {
  const queueResult = await apiRequest(queueUrl('/api/queue', hospitalKey));
  if (hospitalKey !== activeQueueKey) {
    return state;
  }
  state.currentToken = Number(queueResult.queue.current_token);
  state.servingToken = Number(queueResult.queue.serving_token);
  state.nextToken = queueResult.queue.next_token === null ? null : Number(queueResult.queue.next_token);
  state.maxTokens = Number(queueResult.queue.max_tokens);
  state.registeredCount = Number(queueResult.queue.registered_count);
  state.waitingCount = Number(queueResult.queue.waiting_count);
  state.completedCount = Number(queueResult.queue.completed_count);
  state.cancelledCount = Number(queueResult.queue.cancelled_count);
  const estimatedWaitMinutes = queueResult.queue.estimated_wait_minutes;
  state.estimatedWaitMinutes = estimatedWaitMinutes === null || estimatedWaitMinutes === undefined
    ? null
    : Number.isFinite(Number(estimatedWaitMinutes)) ? Number(estimatedWaitMinutes) : null;
  if (![state.currentToken, state.servingToken, state.maxTokens, state.registeredCount, state.waitingCount, state.completedCount, state.cancelledCount].every(Number.isInteger)) {
    throw new Error('The backend returned invalid queue settings.');
  }
  if (adminUser) {
    const tokensResult = await apiRequest(queueUrl('/api/tokens', hospitalKey));
    if (!Array.isArray(tokensResult.tokens)) {
      throw new Error('The backend returned an invalid token list.');
    }
    state.patients = tokensResult.tokens.map((token) => {
      const tokenNumber = Number.parseInt(String(token.token_number).replace(/\D/g, ''), 10);
      const status = String(token.status || '');
      if (!Number.isInteger(tokenNumber) || tokenNumber < 1 || !['waiting', 'serving', 'served', 'cancelled'].includes(status.toLowerCase())) {
        throw new Error(`The backend returned invalid queue data for token ${token.token_number}.`);
      }

      return {
        id: token.patient_id,
        tokenId: token.id,
        token: tokenNumber,
        name: token.patient_name,
        age: token.age,
        gender: token.gender,
        phone: token.phone,
        problem: token.health_problem,
        department: token.department,
        hospitalKey: token.hospital_key || LEGACY_QUEUE_KEY,
        hospitalName: getQueueHospital(token.hospital_key || LEGACY_QUEUE_KEY)?.name || 'Legacy / unassigned registrations',
        registeredAt: token.created_at,
        doctorName: token.doctor_name || '',
        status: status[0].toUpperCase() + status.slice(1).toLowerCase()
      };
    }).sort((first, second) => first.token - second.token);
  } else {
    state.patients = [];
  }
  queueReady = true;
  updateOverview();
  return state;
}

async function refreshSupportInbox() {
  const result = await apiRequest('/api/support');
  if (!Array.isArray(result.requests)) {
    throw new Error('The backend returned an invalid support-request list.');
  }
  const tableBody = document.getElementById('supportTableBody');
  if (!result.requests.length) {
    tableBody.innerHTML = '<tr><td colspan="5" class="table-empty">No support requests have been received.</td></tr>';
    return;
  }
  tableBody.innerHTML = result.requests.map((request) => `
    <tr>
      <td>${escapeHtml(new Date(request.created_at).toLocaleString())}</td>
      <td>${escapeHtml(request.name)}</td>
      <td>${escapeHtml(request.phone)}</td>
      <td>${escapeHtml(request.issue_type)}</td>
      <td>${escapeHtml(request.message)}</td>
    </tr>
  `).join('');
}

async function initializeQueue() {
  const message = document.getElementById('adminMessage');
  queueLoadError = '';
  try {
    const result = await apiRequest('/api/queue/hospitals');
    if (!Array.isArray(result.hospitals) || !result.hospitals.length) {
      throw new Error('The backend did not return any selectable hospitals.');
    }
    queueHospitals = result.hospitals;
    const registrationSelect = document.getElementById('registrationHospital');
    const statusSelect = document.getElementById('statusHospital');
    const adminSelect = document.getElementById('adminHospital');
    [registrationSelect, statusSelect, adminSelect].forEach((select) => {
      const groups = new Map();
      queueHospitals.forEach((hospital) => {
        if (!groups.has(hospital.category)) {
          const group = document.createElement('optgroup');
          group.label = hospital.category;
          groups.set(hospital.category, group);
          select.append(group);
        }
        const option = document.createElement('option');
        option.value = hospital.key;
        option.textContent = hospital.name;
        groups.get(hospital.category).append(option);
      });
    });
    [statusSelect, adminSelect].forEach((select) => {
      const option = document.createElement('option');
      option.value = LEGACY_QUEUE_KEY;
      option.textContent = 'Legacy / unassigned registrations';
      select.append(option);
    });
    adminSelect.value = LEGACY_QUEUE_KEY;
    syncHospitalScheduleForm();
    renderFacilities();
    await refreshQueue(LEGACY_QUEUE_KEY);
    message.textContent = '';
    message.classList.remove('error');
  } catch (error) {
    console.error('Queue initialization error:', error);
    queueLoadError = error.message;
    queueHospitals = fallbackQueueHospitals;
    renderFacilities();
    const registrationSelect = document.getElementById('registrationHospital');
    const statusSelect = document.getElementById('statusHospital');
    const adminSelect = document.getElementById('adminHospital');
    [registrationSelect, statusSelect, adminSelect].forEach((select) => {
      select.replaceChildren();
      const groups = new Map();
      fallbackQueueHospitals.forEach((hospital) => {
        if (!groups.has(hospital.category)) {
          const group = document.createElement('optgroup');
          group.label = hospital.category;
          groups.set(hospital.category, group);
          select.append(group);
        }
        const option = document.createElement('option');
        option.value = hospital.key;
        option.textContent = hospital.name;
        groups.get(hospital.category).append(option);
      });
      if (select === registrationSelect) {
        select.prepend(new Option('Choose a hospital', ''));
        select.value = '';
      } else {
        select.prepend(new Option('Legacy / unassigned registrations', LEGACY_QUEUE_KEY));
        select.value = LEGACY_QUEUE_KEY;
      }
    });
    updateRegistrationDepartments();
    queueReady = false;
    updateOverview();
    message.textContent = error.message;
    message.classList.add('error');
  }
}

function updateRegistrationDepartments() {
  const hospitalKey = document.getElementById('registrationHospital').value;
  const departmentSelect = document.getElementById('department');
  const hospital = getQueueHospital(hospitalKey);
  departmentSelect.replaceChildren(new Option(
    hospital ? 'Choose a department' : 'Choose a hospital first',
    ''
  ));
  if (!hospital) {
    departmentSelect.disabled = true;
    return;
  }
  hospital.departments.forEach((department) => departmentSelect.add(new Option(department, department)));
  departmentSelect.disabled = false;
}

async function selectActiveQueue(hospitalKey) {
  const message = document.getElementById('adminMessage');
  if (activeQueueKey !== hospitalKey) {
    resetDoctorForm();
    document.getElementById('doctorMessage').textContent = '';
  }
  activeQueueKey = hospitalKey;
  queueReady = false;
  queueLoadError = '';
  syncHospitalScheduleForm();
  updateOverview();
  try {
    await refreshQueue(hospitalKey);
    message.textContent = '';
    message.classList.remove('error');
  } catch (error) {
    console.error('Could not load selected hospital queue:', error);
    queueLoadError = error.message;
    updateOverview();
    message.textContent = error.message;
    message.classList.add('error');
  }
}

document.querySelectorAll('[data-view]').forEach((button) => button.addEventListener('click', () => showView(button.dataset.view, button.dataset.target)));
document.getElementById('registrationForm').addEventListener('submit', handleRegistration);
document.getElementById('adminLoginForm').addEventListener('submit', handleAdminLogin);
document.getElementById('adminLogoutButton').addEventListener('click', () => {
  handleAdminLogout().catch((error) => {
    console.error('Administrator sign-out failed:', error);
    document.getElementById('adminAuthMessage').textContent = 'Could not sign out. Please try again.';
  });
});
document.getElementById('refreshSupportButton').addEventListener('click', () => {
  refreshSupportInbox().catch((error) => {
    document.getElementById('adminAuthMessage').textContent = error.message;
  });
});
document.getElementById('registrationHospital').addEventListener('change', (event) => {
  updateRegistrationDepartments();
  const hospitalKey = event.target.value;
  if (!hospitalKey) {
    document.getElementById('adminHospital').value = LEGACY_QUEUE_KEY;
    selectActiveQueue(LEGACY_QUEUE_KEY);
    return;
  }
  document.getElementById('adminHospital').value = hospitalKey;
  selectActiveQueue(hospitalKey);
});
document.getElementById('adminHospital').addEventListener('change', (event) => {
  const hospitalKey = event.target.value;
  const registrationSelect = document.getElementById('registrationHospital');
  registrationSelect.value = hospitalKey === LEGACY_QUEUE_KEY ? '' : hospitalKey;
  updateRegistrationDepartments();
  selectActiveQueue(hospitalKey);
});
document.getElementById('statusForm').addEventListener('submit', handleStatusLookup);
document.getElementById('supportForm').addEventListener('submit', handleSupportSubmission);
document.getElementById('supportIssue').addEventListener('change', updateSupportOtherField);
document.getElementById('limitForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const limitInput = document.getElementById('maxTokenInput');
  const newLimit = Number(limitInput.value);
  const message = document.getElementById('adminMessage');
  if (!Number.isInteger(newLimit) || newLimit < 1 || newLimit > 1000) {
    limitInput.setCustomValidity('Choose a whole-number limit from 1 to 1000.');
    limitInput.reportValidity();
    return;
  }
  limitInput.setCustomValidity('');
  try {
    const result = await apiRequest('/api/queue/limit', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ maxTokens: newLimit, hospitalKey: activeQueueKey })
    });
    state.maxTokens = result.maxTokens;
    await refreshQueue(activeQueueKey);
    message.textContent = `Queue registration limit for ${getQueueHospital()?.name || 'legacy queue'} set to ${result.maxTokens}.`;
    message.classList.remove('error');
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  }
});
document.getElementById('availabilityForm').addEventListener('submit', async (event) => {
  event.preventDefault();
  const message = document.getElementById('availabilityMessage');
  const submitButton = event.currentTarget.querySelector('button[type="submit"]');
  if (activeQueueKey === LEGACY_QUEUE_KEY) {
    message.textContent = 'Select a hospital queue before updating availability.';
    return;
  }
  const openingTime = document.getElementById('openingTime').value;
  const closingTime = document.getElementById('closingTime').value;
  const workingDays = [...document.querySelectorAll('input[name="hospitalWorkingDay"]:checked')]
    .map((input) => Number(input.value));
  if (
    Boolean(openingTime) !== Boolean(closingTime) ||
    (openingTime && (openingTime >= closingTime || !workingDays.length)) ||
    (!openingTime && workingDays.length)
  ) {
    message.textContent = 'Enter both valid hours and at least one working day, or clear all schedule fields.';
    message.classList.add('error');
    return;
  }
  submitButton.disabled = true;
  message.textContent = 'Saving facility hours…';
  try {
    const result = await apiRequest('/api/queue/availability', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hospitalKey: activeQueueKey,
        openingTime,
        closingTime,
        workingDays
      })
    });
    await refreshHospitalAvailability();
    await refreshQueue(activeQueueKey);
    updateOverview();
    message.textContent = 'Facility hours and working days updated.';
    message.classList.remove('error');
  } catch (error) {
    message.textContent = error.message;
    message.classList.add('error');
  } finally {
    submitButton.disabled = activeQueueKey === LEGACY_QUEUE_KEY;
  }
});
document.getElementById('doctorForm').addEventListener('submit', saveDoctor);
document.getElementById('doctorCancelEdit').addEventListener('click', () => {
  resetDoctorForm();
  const message = document.getElementById('doctorMessage');
  message.textContent = 'Doctor form cleared.';
  message.classList.remove('error');
});
document.getElementById('doctorList').addEventListener('click', handleDoctorListClick);
document.getElementById('patientTableBody').addEventListener('click', (event) => {
  const button = event.target.closest('[data-token-action]');
  if (!button) {
    return;
  }
  if (button.dataset.tokenAction === 'cancel' && !window.confirm('Cancel this waiting token? This action cannot be undone.')) {
    return;
  }
  button.disabled = true;
  const status = button.dataset.tokenAction === 'complete' ? 'Served' : 'Cancelled';
  updatePatientStatus(button.dataset.tokenId, status).catch((error) => {
    console.error('Token status update failed:', error);
    document.getElementById('adminMessage').textContent = error.message;
    document.getElementById('adminMessage').classList.add('error');
    button.disabled = false;
  });
});
document.getElementById('maxTokenInput').addEventListener('input', (event) => event.target.setCustomValidity(''));
document.getElementById('nextPatientButton').addEventListener('click', callNextPatient);
document.getElementById('resetQueueButton').addEventListener('click', resetQueue);
renderFacilities();
updateSupportOtherField();
updateRegistrationDepartments();
updateCurrentDateTime();
updateOverview();
initializeAdminAuth();
initializeQueue();
window.setInterval(() => {
  if (document.hidden) {
    return;
  }
  refreshQueue(activeQueueKey).catch((error) => {
    console.error('Queue refresh error:', error);
    queueReady = false;
    queueLoadError = error.message;
    updateOverview();
    const message = document.getElementById('adminMessage');
    message.textContent = 'Live queue updates are unavailable. Check the server connection.';
    message.classList.add('error');
  });
  if (document.querySelector('.active-view')?.id === 'status' && lastStatusLookup) {
    refreshTokenStatus(lastStatusLookup);
  }
}, 5000);
window.setInterval(updateCurrentDateTime, 1000);
window.setInterval(() => {
  if (document.hidden) {
    return;
  }
  refreshHospitalAvailability().catch((error) => {
    console.error('Hospital availability refresh error:', error);
  });
}, 15000);