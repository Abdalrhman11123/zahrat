const form = document.getElementById("studentForm");
const messageBox = document.getElementById("messageBox");
const submitBtn = document.getElementById("submitBtn");

function showMessage(type, text) {
  messageBox.className = `message ${type}`;
  messageBox.textContent = text;
}

function clearMessage() {
  messageBox.className = "message hidden";
  messageBox.textContent = "";
}

function validatePhone(phone) {
  return /^(\+?218|0)?9[1-6][0-9]{7}$/.test(phone.replace(/\s+/g, ""));
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  clearMessage();

  const studentName = document.getElementById("studentName").value.trim();
  const studyYear = document.getElementById("studyYear").value.trim();
  const parentPhone = document.getElementById("parentPhone").value.trim();

  if (!studentName || !studyYear || !parentPhone) {
    showMessage("error", "الرجاء تعبئة جميع الحقول.");
    return;
  }

  if (!validatePhone(parentPhone)) {
    showMessage("error", "رقم ولي الأمر غير صحيح. استخدم رقم ليبي مثل 09xxxxxxxx.");
    return;
  }

  submitBtn.disabled = true;
  submitBtn.textContent = "جاري الإرسال...";

  const { error } = await db.from("students").insert({
    student_name: studentName,
    study_year: studyYear,
    parent_phone: parentPhone
  });

  submitBtn.disabled = false;
  submitBtn.textContent = "إرسال بيانات الطالب";

  if (error) {
    showMessage("error", `حدث خطأ أثناء الإرسال: ${error.message}`);
    return;
  }

  form.reset();
  showMessage("success", "تم إرسال بيانات الطالب بنجاح.");
});
