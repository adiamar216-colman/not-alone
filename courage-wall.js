const courageWallForm = document.querySelector("[data-courage-wall-form]");
const courageWallPosts = document.querySelector("[data-courage-wall-posts]");
const courageWallStatus = document.querySelector("[data-courage-wall-status]");
const courageCategoryLabels = { encouragement: "מילת עידוד", compliment: "פרגון", brave_moment: "רגע אמיץ" };

async function loadCourageWall() {
  if (!courageWallPosts) return;
  try {
    const response = await fetch("/api/courage-wall");
    if (!response.ok) throw new Error("Wall API unavailable");
    const data = await response.json();
    courageWallPosts.innerHTML = "";
    if (!data.posts.length) {
      courageWallPosts.innerHTML = '<p class="empty-wall">הקיר מחכה למילה הטובה הראשונה.</p>';
      return;
    }
    data.posts.forEach((post) => {
      const article = document.createElement("article");
      article.className = "courage-post";
      const label = document.createElement("span");
      label.textContent = courageCategoryLabels[post.category] || "מילה טובה";
      const message = document.createElement("p");
      message.textContent = post.message;
      article.append(label, message);
      courageWallPosts.append(article);
    });
  } catch (error) {
    courageWallPosts.innerHTML = '<p class="empty-wall">הקיר לא זמין כרגע. נסו שוב בעוד רגע.</p>';
  }
}

courageWallForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  courageWallStatus.classList.remove("is-error");
  const formData = new FormData(courageWallForm);
  try {
    const response = await fetch("/api/courage-wall", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ category: formData.get("category"), message: formData.get("message") })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "לא הצלחנו לפרסם את ההודעה.");
    courageWallForm.reset();
    courageWallStatus.textContent = "המילה הטובה נוספה לקיר. תודה ששיתפתם.";
    await loadCourageWall();
  } catch (error) {
    courageWallStatus.textContent = error.message;
    courageWallStatus.classList.add("is-error");
  }
});

loadCourageWall();
