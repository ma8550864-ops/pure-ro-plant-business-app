
(function () {
    const client = window.supabaseClient;

    const KEYS = {
        customers: "pure_ro_customers",
        deliveries: "pure_ro_deliveries",
        payments: "pure_ro_payments"
    };

    const PENDING_KEY = "pure_ro_pending_sync_v1";

    const originalSetItem = Storage.prototype.setItem;

    const snapshots = {};
    let pending = {};
    let syncing = false;
    let watcherInstalled = false;

    // -----------------------------
    // Pending queue
    // -----------------------------

    function loadPendingQueue() {
        try {
            pending = JSON.parse(
                localStorage.getItem(PENDING_KEY) || "{}"
            );
        } catch (error) {
            pending = {};
        }

        Object.keys(KEYS).forEach(name => {
            if (!pending[name]) pending[name] = {};
        });
    }

    function savePendingQueue() {
        originalSetItem.call(
            localStorage,
            PENDING_KEY,
            JSON.stringify(pending)
        );
    }

    function pendingCount() {
        return Object.values(pending).reduce(
            (total, records) => total + Object.keys(records).length,
            0
        );
    }

    // -----------------------------
    // Sync status on screen
    // -----------------------------

    function setStatus(message, color) {
        let notice = document.getElementById("pureROSyncStatus");

        if (!notice) {
            notice = document.createElement("div");
            notice.id = "pureROSyncStatus";

            notice.style.cssText =
                "position:fixed;bottom:15px;right:15px;" +
                "padding:10px 15px;border-radius:8px;" +
                "color:white;font-size:13px;font-weight:600;" +
                "z-index:99999;box-shadow:0 2px 8px #0002;";

            document.body.appendChild(notice);
        }

        notice.textContent = message;
        notice.style.background = color;
    }

    function showError(error) {
        console.error("Supabase sync error:", error);

        setStatus(
            "Sync pending - " + (error.message || "Please retry"),
            "#b42318"
        );
    }

    // -----------------------------
    // Database conversions
    // -----------------------------

    function customerFromDB(row) {
        return {
            id: row.id,
            name: row.name,
            phone: row.phone || "",
            address: row.address || "",
            billingType: row.billing_type.toLowerCase(),
            price: Number(row.bottle_price),
            openingBalance: Number(row.opening_balance),
            createdAt: row.created_at
        };
    }

    function customerToDB(item) {
        return {
            id: item.id,
            name: item.name,
            phone: item.phone || null,
            address: item.address || null,
            billing_type:
                String(item.billingType).toLowerCase() === "monthly"
                    ? "Monthly"
                    : "Daily",
            bottle_price: Number(item.price),
            opening_balance: Number(item.openingBalance || 0),
            created_at: item.createdAt || new Date().toISOString()
        };
    }

    function deliveryFromDB(row, customers) {
        const customer = customers.find(
            item => item.id === row.customer_id
        );

        return {
            id: row.id,
            customerId: row.customer_id,
            customerName: customer
                ? customer.name
                : "Unknown Customer",
            date: row.delivery_date,
            bottles: Number(row.bottles),
            rate: Number(row.rate),
            amount: Number(row.amount)
        };
    }

    function deliveryToDB(item) {
        return {
            id: item.id,
            customer_id: item.customerId,
            delivery_date: item.date,
            bottles: Number(item.bottles),
            rate: Number(item.rate),
            amount: Number(item.amount)
        };
    }

    function paymentFromDB(row, customers) {
        const customer = customers.find(
            item => item.id === row.customer_id
        );

        return {
            id: row.id,
            customerId: row.customer_id,
            customerName: customer
                ? customer.name
                : "Unknown Customer",
            date: row.payment_date,
            amount: Number(row.amount),
            note: row.note || ""
        };
    }

    function paymentToDB(item) {
        return {
            id: item.id,
            customer_id: item.customerId,
            payment_date: item.date,
            amount: Number(item.amount),
            note: item.note || null
        };
    }

    const converters = {
        customers: customerToDB,
        deliveries: deliveryToDB,
        payments: paymentToDB
    };

    // -----------------------------
    // Apply unsynced changes after
    // loading cloud data
    // -----------------------------

    function applyPendingChanges(name, cloudItems) {
        const records = new Map(
            cloudItems.map(item => [item.id, item])
        );

        Object.entries(pending[name] || {}).forEach(
            ([id, operation]) => {
                if (operation.action === "delete") {
                    records.delete(id);
                } else {
                    records.set(id, operation.item);
                }
            }
        );

        return Array.from(records.values());
    }

    // -----------------------------
    // Upload or delete one record
    // -----------------------------

    async function syncRecord(name, id, operation) {
        const table = client.schema("public").from(name);

        if (operation.action === "delete") {
            const { error } = await table
                .delete()
                .eq("id", id);

            if (error) throw error;
            return;
        }

        const row = converters[name](operation.item);

        const { error } = await table.upsert(
            row,
            { onConflict: "id" }
        );

        if (error) throw error;
    }

    // -----------------------------
    // Automatic cloud sync
    // -----------------------------

    async function syncPending() {
        if (syncing) return;

        if (!navigator.onLine) {
            setStatus("Offline - entries saved on device", "#b7791f");
            return;
        }

        if (pendingCount() === 0) {
            setStatus("All data synced", "#16803c");
            return;
        }

        syncing = true;
        setStatus("Syncing pending entries...", "#2563a6");

        try {
            // Upload records in parent-first order.
            const uploadOrder = [
                "customers",
                "deliveries",
                "payments"
            ];

            for (const name of uploadOrder) {
                const records = Object.entries(pending[name]);

                for (const [id, operation] of records) {
                    if (!navigator.onLine) {
                        throw new Error("Internet connection lost.");
                    }

                    if (operation.action !== "upsert") continue;

                    await syncRecord(name, id, operation);

                    // Remove only the exact operation that succeeded.
                    if (
                        JSON.stringify(pending[name][id]) ===
                        JSON.stringify(operation)
                    ) {
                        delete pending[name][id];
                        savePendingQueue();
                    }
                }
            }

            // Delete child records before customers.
            const deleteOrder = [
                "deliveries",
                "payments",
                "customers"
            ];

            for (const name of deleteOrder) {
                const records = Object.entries(pending[name]);

                for (const [id, operation] of records) {
                    if (!navigator.onLine) {
                        throw new Error("Internet connection lost.");
                    }

                    if (operation.action !== "delete") continue;

                    await syncRecord(name, id, operation);

                    if (
                        JSON.stringify(pending[name][id]) ===
                        JSON.stringify(operation)
                    ) {
                        delete pending[name][id];
                        savePendingQueue();
                    }
                }
            }

            if (pendingCount() === 0) {
                setStatus("All data synced", "#16803c");
            } else {
                setStatus("Some entries are still pending", "#b7791f");
            }

        } catch (error) {
            showError(error);
        } finally {
            syncing = false;
        }
    }

    // -----------------------------
    // Watch localStorage changes
    // -----------------------------

    function installWatcher() {
        if (watcherInstalled) return;

        watcherInstalled = true;

        Storage.prototype.setItem = function (key, value) {
            originalSetItem.call(this, key, value);

            if (
                this !== localStorage ||
                !Object.values(KEYS).includes(key)
            ) {
                return;
            }

            try {
                const name = Object.keys(KEYS).find(
                    item => KEYS[item] === key
                );

                const previous = JSON.parse(
                    snapshots[key] || "[]"
                );

                const current = JSON.parse(value || "[]");

                const oldIds = new Set(
                    previous.map(item => item.id)
                );

                const newIds = new Set(
                    current.map(item => item.id)
                );

                // New or edited records
                current.forEach(item => {
                    const oldItem = previous.find(
                        old => old.id === item.id
                    );

                    if (
                        !oldItem ||
                        JSON.stringify(oldItem) !== JSON.stringify(item)
                    ) {
                        pending[name][item.id] = {
                            action: "upsert",
                            item
                        };
                    }
                });

                // Deleted records
                oldIds.forEach(id => {
                    if (!newIds.has(id)) {
                        pending[name][id] = {
                            action: "delete"
                        };
                    }
                });

                snapshots[key] = value;

                // Save pending work before attempting cloud sync.
                savePendingQueue();

                if (!navigator.onLine) {
                    setStatus(
                        "Offline - entries saved on device",
                        "#b7791f"
                    );
                } else {
                    syncPending();
                }

            } catch (error) {
                showError(error);
            }
        };
    }

    // -----------------------------
    // Load cloud data or local data
    // -----------------------------

    async function load() {
        if (!client) {
            throw new Error("Supabase client is missing.");
        }

        loadPendingQueue();

        try {
            const [c, d, p] = await Promise.all([
                client.schema("public").from("customers").select("*"),
                client.schema("public").from("deliveries").select("*"),
                client.schema("public").from("payments").select("*")
            ]);

            if (c.error) throw c.error;
            if (d.error) throw d.error;
            if (p.error) throw p.error;

            let customers = c.data.map(customerFromDB);

            customers = applyPendingChanges(
                "customers",
                customers
            );

            const deliveries = applyPendingChanges(
                "deliveries",
                d.data.map(row => deliveryFromDB(row, customers))
            );

            const payments = applyPendingChanges(
                "payments",
                p.data.map(row => paymentFromDB(row, customers))
            );

            const data = {
                customers,
                deliveries,
                payments
            };

            Object.entries(KEYS).forEach(([name, key]) => {
                const value = JSON.stringify(data[name]);

                originalSetItem.call(localStorage, key, value);
                snapshots[key] = value;
            });

            installWatcher();

            if (pendingCount() > 0) {
                syncPending();
            } else {
                setStatus("All data synced", "#16803c");
            }

        } catch (error) {
            // If cloud is unavailable, continue with saved local data.
            const hasLocalData = Object.values(KEYS).every(
                key => localStorage.getItem(key) !== null
            );

            if (!hasLocalData) {
                throw error;
            }

            Object.entries(KEYS).forEach(([name, key]) => {
                snapshots[key] = localStorage.getItem(key) || "[]";
            });

            installWatcher();

            setStatus(
                "Offline - using saved device data",
                "#b7791f"
            );

            console.warn(
                "Could not load cloud data. Using local data:",
                error
            );
        }
    }

    // -----------------------------
    // Retry automatically on reconnect
    // -----------------------------

    window.addEventListener("online", () => {
        syncPending();
    });

    window.addEventListener("offline", () => {
        setStatus(
            "Offline - entries saved on device",
            "#b7791f"
        );
    });

    window.PureROData = {
        load,
        syncPending
    };
})();
