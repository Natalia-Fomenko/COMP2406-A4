// Handles deleting users from the users page
// after confirmation from the admin.
document.addEventListener("DOMContentLoaded", () => {
    const deleteButtons = document.querySelectorAll(".delete-btn");

    deleteButtons.forEach((button) => {
        button.addEventListener("click", async () => {
            const userId = button.dataset.id;
            const userItem = button.closest("li");

            const confirmed = confirm("Are you sure you want to delete this user?");
            if (!confirmed) {
                return;
            }

            try {
                const response = await fetch(`/users/${userId}`, {
                    method: "DELETE"
                });

                if (!response.ok) {
                    const message = await response.text();
                    alert(message || "Failed to delete user");
                    return;
                }

                alert("User deleted");

                if (userItem) {
                    userItem.remove();
                }
            } catch (error) {
                console.error("Delete user error:", error);
                alert("Network error");
            }
        });
    });
});