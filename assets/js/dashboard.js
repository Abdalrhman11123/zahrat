const messageBox = document.getElementById("messageBox");
const tableBody = document.getElementById("studentsTableBody");
const studentsCount = document.getElementById("studentsCount");
const searchInput = document.getElementById("searchInput");
const studyYearFilter = document.getElementById("studyYearFilter");
const selectedYearLabel = document.getElementById("selectedYearLabel");
const refreshBtn = document.getElementById("refreshBtn");
const logoutBtn = document.getElementById("logoutBtn");
const editDialog = document.getElementById("editDialog");
const editForm = document.getElementById("editForm");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const adminSettingsForm = document.getElementById("adminSettingsForm");
const currentAdminLabel = document.getElementById("currentAdminLabel");
const newUsernameInput = document.getElementById("newUsername");
const newPasswordInput = document.getElementById("newPassword");
const confirmPasswordInput = document.getElementById("confirmPassword");
const saveAdminBtn = document.getElementById("saveAdminBtn");
const adminSettingsToggle = document.getElementById("adminSettingsToggle");
const adminSettingsBody = document.getElementById("adminSettingsBody");
const adminSettingsArrow = document.getElementById("adminSettingsArrow");

let students = [];

function getAdminUsername() {
  return sessionStorage.getItem("school_admin_username") || "";
}

function getAdminPassword() {
  return sessionStorage.getItem("school_admin_password") || "";
}

function setAdminSession(username, password) {
  sessionStorage.setItem("school_admin_username", username);
  sessionStorage.setItem("school_admin_password", password);
}

function clearAdminSession() {
  sessionStorage.removeItem("school_admin_username");
  sessionStorage.removeItem("school_admin_password");
}

function syncAdminSettingsForm() {
  const username = getAdminUsername();
  currentAdminLabel.textContent = `المستخدم الحالي: ${username || "-"}`;
  newUsernameInput.value = username;
  newPasswordInput.value = "";
  confirmPasswordInput.value = "";
}

function showMessage(type, text) {
  messageBox.className = `message ${type}`;
  messageBox.textContent = text;
}

function clearMessage() {
  messageBox.className = "message hidden";
  messageBox.textContent = "";
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDate(value) {
  if (!value) return "-";
  return new Intl.DateTimeFormat("ar-LY", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function validatePhone(phone) {
  return /^(\+?218|0)?9[1-6][0-9]{7}$/.test(phone.replace(/\s+/g, ""));
}

async function guardAdmin() {
  const username = getAdminUsername();
  const password = getAdminPassword();

  if (!username || !password) {
    window.location.href = "admin-login.html";
    return false;
  }

  const { data, error } = await db.rpc("admin_login", {
    p_username: username,
    p_password: password
  });

  if (error || data !== true) {
    clearAdminSession();
    window.location.href = "admin-login.html";
    return false;
  }

  syncAdminSettingsForm();
  return true;
}

function renderTable(list) {
  studentsCount.textContent = String(list.length);

  if (!list.length) {
    tableBody.innerHTML = `
      <tr>
        <td colspan="5" class="empty-cell">لا توجد بيانات طلبة حاليًا.</td>
      </tr>
    `;
    return;
  }

  tableBody.innerHTML = list.map((student) => {
    const studentId = String(student.id);

    return `
      <tr class="student-name-row">
        <td colspan="5">
          <button class="student-name-btn" onclick="toggleStudentDetails('${studentId}')">
            ${escapeHtml(student.student_name)}
            <span class="student-click-hint">اضغط لعرض التفاصيل</span>
          </button>
        </td>
      </tr>

      <tr id="student-details-${studentId}" class="student-details-row hidden-row">
        <td data-label="اسم الطالب">${escapeHtml(student.student_name)}</td>
        <td data-label="السنة الدراسية">${escapeHtml(student.study_year)}</td>
        <td data-label="رقم ولي الأمر">${escapeHtml(student.parent_phone)}</td>
        <td data-label="تاريخ الإضافة">${formatDate(student.created_at)}</td>
        <td data-label="الإجراءات">
          <div class="row-actions">
            <button class="outline-btn" onclick="openEdit('${studentId}')">تعديل</button>
            <button class="danger-btn" onclick="deleteStudent('${studentId}')">حذف</button>
          </div>
        </td>
      </tr>
    `;
  }).join("");
}
window.toggleStudentDetails = function (id) {
  const detailsRow = document.getElementById(`student-details-${id}`);

  if (!detailsRow) return;

  detailsRow.classList.toggle("hidden-row");
};
function renderStudents() {
  const term = (searchInput?.value || "").trim().toLowerCase();
  const selectedYear = studyYearFilter?.value || "";

  let filtered = students.filter((student) => {
    const studentName = String(student.student_name || "").toLowerCase();
    const studyYear = String(student.study_year || "");
    const parentPhone = String(student.parent_phone || "");

    const matchesSearch =
      studentName.includes(term) ||
      parentPhone.includes(term);

    const matchesYear =
      selectedYear === "" || studyYear === selectedYear;

    return matchesSearch && matchesYear;
  });

  filtered.sort((a, b) => {
    return String(a.student_name || "").localeCompare(
      String(b.student_name || ""),
      "ar",
      { sensitivity: "base" }
    );
  });

  if (selectedYearLabel) {
    selectedYearLabel.textContent = selectedYear
      ? `طلبة السنة الدراسية: ${selectedYear} — العدد: ${filtered.length}`
      : `كل السنوات الدراسية — العدد: ${filtered.length}`;
  }

  renderTable(filtered);
}

async function loadStudents() {
  clearMessage();
  tableBody.innerHTML = `<tr><td colspan="5" class="empty-cell">جاري تحميل البيانات...</td></tr>`;

  const { data, error } = await db.rpc("admin_students_list", {
    p_username: getAdminUsername(),
    p_password: getAdminPassword()
  });

  if (error) {
    showMessage("error", `تعذر تحميل بيانات الطلبة: ${error.message}`);
    tableBody.innerHTML = `<tr><td colspan="5" class="empty-cell">حدث خطأ أثناء تحميل البيانات.</td></tr>`;
    return;
  }

  students = data || [];
  renderStudents();
}

window.openEdit = function (id) {
  const student = students.find((item) => item.id === id);

  if (!student) return;

  document.getElementById("editId").value = student.id;
  document.getElementById("editStudentName").value = student.student_name || "";
  document.getElementById("editStudyYear").value = student.study_year || "";
  document.getElementById("editParentPhone").value = student.parent_phone || "";

  editDialog.showModal();
};

window.deleteStudent = async function (id) {
  const student = students.find((item) => item.id === id);
  const name = student?.student_name || "هذا الطالب";

  if (!confirm(`هل أنت متأكد من حذف بيانات ${name}؟`)) return;

  const { error } = await db.rpc("admin_students_delete", {
    p_username: getAdminUsername(),
    p_password: getAdminPassword(),
    p_student_id: id
  });

  if (error) {
    showMessage("error", `تعذر حذف الطالب: ${error.message}`);
    return;
  }

  showMessage("success", "تم حذف بيانات الطالب بنجاح.");
  await loadStudents();
};

editForm.addEventListener("submit", async (event) => {
  event.preventDefault();

  const id = document.getElementById("editId").value;
  const studentName = document.getElementById("editStudentName").value.trim();
  const studyYear = document.getElementById("editStudyYear").value.trim();
  const parentPhone = document.getElementById("editParentPhone").value.trim();

  if (!id || !studentName || !studyYear || !parentPhone) {
    showMessage("error", "الرجاء تعبئة جميع بيانات التعديل.");
    return;
  }

  if (!validatePhone(parentPhone)) {
    showMessage("error", "رقم ولي الأمر غير صحيح. استخدم رقم ليبي مثل 09xxxxxxxx.");
    return;
  }

  const { error } = await db.rpc("admin_students_update", {
    p_username: getAdminUsername(),
    p_password: getAdminPassword(),
    p_student_id: id,
    p_student_name: studentName,
    p_study_year: studyYear,
    p_parent_phone: parentPhone
  });

  if (error) {
    showMessage("error", `تعذر تعديل بيانات الطالب: ${error.message}`);
    return;
  }

  editDialog.close();
  showMessage("success", "تم تعديل بيانات الطالب بنجاح.");
  await loadStudents();
});


adminSettingsForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const newUsername = newUsernameInput.value.trim();
  const newPassword = newPasswordInput.value;
  const confirmPassword = confirmPasswordInput.value;

  if (!newUsername || !newPassword || !confirmPassword) {
    showMessage("error", "الرجاء تعبئة اسم المستخدم وكلمة المرور الجديدة.");
    return;
  }

  if (newUsername.length < 3) {
    showMessage("error", "اسم المستخدم يجب أن يكون 3 أحرف على الأقل.");
    return;
  }

  if (newPassword.length < 4) {
    showMessage("error", "كلمة المرور يجب أن تكون 4 أحرف على الأقل.");
    return;
  }

  if (newPassword !== confirmPassword) {
    showMessage("error", "كلمة المرور وتأكيدها غير متطابقين.");
    return;
  }

  saveAdminBtn.disabled = true;
  saveAdminBtn.textContent = "جاري الحفظ...";

  const { data, error } = await db.rpc("admin_credentials_update", {
    p_current_username: getAdminUsername(),
    p_current_password: getAdminPassword(),
    p_new_username: newUsername,
    p_new_password: newPassword
  });

  saveAdminBtn.disabled = false;
  saveAdminBtn.textContent = "حفظ بيانات المسؤول";

  if (error) {
    showMessage("error", `تعذر حفظ بيانات المسؤول: ${error.message}`);
    return;
  }

  const updatedUsername = data?.[0]?.username || newUsername;
  setAdminSession(updatedUsername, newPassword);
  syncAdminSettingsForm();
  showMessage("success", "تم تغيير اسم المستخدم وكلمة المرور بنجاح.");
});

cancelEditBtn.addEventListener("click", () => editDialog.close());
refreshBtn.addEventListener("click", loadStudents);

searchInput?.addEventListener("input", renderStudents);
studyYearFilter?.addEventListener("change", renderStudents);

adminSettingsToggle?.addEventListener("click", () => {
  adminSettingsBody.classList.toggle("hidden-panel");

  const isOpen = !adminSettingsBody.classList.contains("hidden-panel");

  adminSettingsToggle.classList.toggle("is-open", isOpen);

  if (adminSettingsArrow) {
    adminSettingsArrow.textContent = isOpen ? "⌃" : "⌄";
  }
});

logoutBtn.addEventListener("click", () => {
  clearAdminSession();
  window.location.href = "admin-login.html";
});

(async function init() {
  const ok = await guardAdmin();
  if (ok) await loadStudents();
})();