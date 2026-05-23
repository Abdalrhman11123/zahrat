const form = document.getElementById("loginForm");
const messageBox = document.getElementById("messageBox");
const loginBtn = document.getElementById("loginBtn");

function showMessage(type, text) {
  messageBox.className = `message ${type}`;
  messageBox.textContent = text;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();

  const username = document.getElementById("username").value.trim();
  const password = document.getElementById("password").value;

  if (!username || !password) {
    showMessage("error", "الرجاء إدخال اسم المستخدم وكلمة المرور.");
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = "جاري التحقق...";

  const { data, error } = await db.rpc("admin_login", {
    p_username: username,
    p_password: password
  });

  loginBtn.disabled = false;
  loginBtn.textContent = "دخول لوحة التحكم";

  if (error || data !== true) {
    showMessage("error", "اسم المستخدم أو كلمة المرور غير صحيحة.");
    return;
  }

  sessionStorage.setItem("school_admin_username", username);
  sessionStorage.setItem("school_admin_password", password);
  window.location.href = "dashboard.html";
});
