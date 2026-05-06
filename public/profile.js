// Handles the profile page form by validating the input
// and sending updated user information to the server.
document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("profileForm");

    if (!form) {
        return;
    }

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        const username = form.username.value.trim();
        const password = form.password.value;
        const confirmPassword = form.confirmPassword.value;
        const privacy = form.privacy.checked;

        if (!username || !password || !confirmPassword) {
            alert("All fields are required");
            return;
        }

        if (password !== confirmPassword) {
            alert("Passwords do not match");
            return;
        }

        const pathParts = window.location.pathname.split("/").filter(Boolean);
        const userId = pathParts[pathParts.length - 1];

        const profileData = {
            username,
            password,
            privacy
        };

        try {
            // Send the updated profile data to the server.
            const response = await fetch(`/users/${userId}`, {
                method: "PUT",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(profileData)
            });

            if (!response.ok) {
                const message = await response.text();
                alert(message || "Update failed");
                return;
            }

            alert("Profile updated successfully");

            const isOwner = form.dataset.isOwner === "true";
            const isAdmin = form.dataset.isAdmin === "true";

            if (isAdmin && !isOwner && privacy) {
                window.location.href = "/users";
            } else {
                window.location.reload();
            }
        } catch (error) {
            console.error("Profile update error:", error);
            alert("Network error");
        }
    });
});