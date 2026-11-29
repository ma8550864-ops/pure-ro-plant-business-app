
(function () {
    const client = window.supabaseClient;

    let resolveReady;

    window.PureROAuth = {
        user: null,
        ready: new Promise(resolve => {
            resolveReady = resolve;
        }),
        logout: null
    };

    // -----------------------------
    // Login Screen
    // -----------------------------

    function createLoginScreen() {
        const app = document.querySelector(".app-container");
        if (app) app.style.display = "none";

        const screen = document.createElement("div");
        screen.id = "supabaseLoginScreen";

        screen.innerHTML = `
            <div style="
                width:min(420px,90%);
                background:white;
                padding:30px;
                border-radius:16px;
                box-shadow:0 10px 35px rgba(0,0,0,.12);
            ">
                <h2 style="color:#087f8c;margin-bottom:8px;">
                    PURE RO PLANT
                </h2>

                <p style="margin-bottom:22px;color:#71818a;">
                    Login to your business account
                </p>

                <form id="supabaseLoginForm">
                    <label>Email Address</label>

                    <input id="loginEmail" type="email"
                        required placeholder="Enter your email"
                        style="width:100%;padding:12px;margin:8px 0 16px;
                        border:1px solid #ddd;border-radius:8px;">

                    <label>Password</label>

                    <input id="loginPassword" type="password"
                        required placeholder="Enter your password"
                        style="width:100%;padding:12px;margin:8px 0 16px;
                        border:1px solid #ddd;border-radius:8px;">

                    <button type="submit"
                        style="width:100%;padding:13px;background:#087f8c;
                        color:white;border:0;border-radius:8px;
                        font-weight:bold;cursor:pointer;">
                        Login
                    </button>

                    <p id="loginMessage"
                        style="color:#c0392b;margin-top:14px;font-size:14px;">
                    </p>
                </form>
            </div>
        `;

        screen.style.cssText = `
            min-height:100vh;
            display:flex;
            justify-content:center;
            align-items:center;
            background:#f5f8fa;
            font-family:Arial,sans-serif;
        `;

        document.body.prepend(screen);

        return screen;
    }

    // -----------------------------
    // Logout Button
    // -----------------------------

    function createLogoutButton() {
        let button = document.getElementById("pureROLogoutButton");

        if (button) return;

        button = document.createElement("button");
        button.id = "pureROLogoutButton";
        button.textContent = "Logout";

        button.style.cssText = `
            position:fixed;
            top:15px;
            right:18px;
            z-index:99998;
            padding:10px 18px;
            background:#b42318;
            color:white;
            border:0;
            border-radius:8px;
            font-size:13px;
            font-weight:bold;
            cursor:pointer;
            box-shadow:0 2px 8px rgba(0,0,0,.15);
        `;

        button.addEventListener("click", async () => {
            const confirmed = confirm(
                "Are you sure you want to logout?"
            );

            if (!confirmed) return;

            button.disabled = true;
            button.textContent = "Logging out...";

            const { error } = await client.auth.signOut();

            if (error) {
                alert("Logout failed: " + error.message);
                button.disabled = false;
                button.textContent = "Logout";
                return;
            }

            window.PureROAuth.user = null;

            // Reload app and return to login screen.
            window.location.reload();
        });

        document.body.appendChild(button);
    }

    // -----------------------------
    // Login
    // -----------------------------

    async function start() {
        const screen = createLoginScreen();

        if (!client) {
            screen.querySelector("#loginMessage").textContent =
                "Supabase configuration not found. Please check your config file.";
            return;
        }

        const message = screen.querySelector("#loginMessage");

        const { data, error } = await client.auth.getSession();

        if (error) {
            message.textContent = error.message;
            return;
        }

        // Existing session found
        if (data.session) {
            window.PureROAuth.user = data.session.user;

            screen.remove();

            const app = document.querySelector(".app-container");
            if (app) app.style.display = "";

            createLogoutButton();

            resolveReady(data.session);
            return;
        }

        // No session: show login form
        screen.querySelector("#supabaseLoginForm")
            .addEventListener("submit", async event => {
                event.preventDefault();

                const button = event.currentTarget.querySelector("button");

                button.disabled = true;
                button.textContent = "Logging in...";
                message.textContent = "";

                const email = screen
                    .querySelector("#loginEmail").value.trim();

                const password = screen
                    .querySelector("#loginPassword").value;

                try {
                    const { data: loginData, error: loginError } =
                        await client.auth.signInWithPassword({
                            email,
                            password
                        });

                    if (loginError) throw loginError;

                    window.PureROAuth.user = loginData.user;

                    screen.remove();

                    const app = document.querySelector(".app-container");
                    if (app) app.style.display = "";

                    createLogoutButton();

                    resolveReady(loginData.session);

                } catch (error) {
                    message.textContent = error.message;
                    button.disabled = false;
                    button.textContent = "Login";
                }
            });
    }

    // Public logout function
    window.PureROAuth.logout = async function () {
        const { error } = await client.auth.signOut();

        if (error) throw error;

        window.PureROAuth.user = null;
        window.location.reload();
    };

    start().catch(error => {
        console.error("Supabase authentication error:", error);
    });
})();
