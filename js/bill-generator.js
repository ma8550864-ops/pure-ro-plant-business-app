
(function () {
    function calculateBill(customer, month) {
        const deliveries = window.PureRODeliveries.getAll()
            .filter(d => d.customerId === customer.id);

        const payments = window.PureROPayments.getAll()
            .filter(p => p.customerId === customer.id);

        const previousDeliveries = deliveries.filter(d => d.date.slice(0, 7) < month);
        const previousPayments = payments.filter(p => p.date.slice(0, 7) < month);

        const opening = Number(customer.openingBalance || 0) +
            previousDeliveries.reduce((s, d) => s + Number(d.amount), 0) -
            previousPayments.reduce((s, p) => s + Number(p.amount), 0);

        const monthDeliveries = deliveries.filter(d => d.date.startsWith(month))
            .sort((a, b) => a.date.localeCompare(b.date));

        const monthPayments = payments.filter(p => p.date.startsWith(month));

        const bottles = monthDeliveries.reduce((s, d) => s + Number(d.bottles), 0);
        const bill = monthDeliveries.reduce((s, d) => s + Number(d.amount), 0);
        const received = monthPayments.reduce((s, p) => s + Number(p.amount), 0);

        return {
            opening,
            deliveries: monthDeliveries,
            bottles,
            bill,
            received,
            closing: opening + bill - received
        };
    }

    function fillCustomers() {
        const select = document.getElementById("billCustomer");
        const customers = window.PureROCustomers.getAll()
            .filter(c => c.billingType === "monthly");

        select.innerHTML = `<option value="">Select Monthly Customer</option>` +
            customers.map(c => `<option value="${c.id}">${c.name}</option>`).join("");
    }

    function generate() {
        const customer = window.PureROCustomers.get(
            document.getElementById("billCustomer").value
        );
        const month = document.getElementById("billMonth").value;

        if (!customer || customer.billingType !== "monthly" || !month) {
            alert("Please select a monthly customer and billing month.");
            return;
        }

        const data = calculateBill(customer, month);
        const preview = document.getElementById("billPreview");

        const monthName = new Date(month + "-01T12:00:00").toLocaleDateString(
            "en-PK", { month: "long", year: "numeric" }
        );

        preview.innerHTML = `
            <div class="invoice-container">
                <div class="invoice-header">
                    <div>
                        <h2>PURE RO PLANT</h2>
                        <p>Water Supply Monthly Invoice</p>
                    </div>
                    <div>
                        <h2>INVOICE</h2>
                        <p>${monthName}</p>
                    </div>
                </div>

                <div class="invoice-details">
                    <div>
                        <strong>Customer</strong>
                        <p>${customer.name}</p>
                        <p>${customer.phone || ""}</p>
                        <p>${customer.address || ""}</p>
                    </div>
                    <div>
                        <strong>Billing Period</strong>
                        <p>${monthName}</p>
                        <p>Billing Type: Monthly</p>
                    </div>
                </div>

                <h3>Delivery Details</h3>
                <div class="table-wrapper">
                    <table class="invoice-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Bottles</th>
                                <th>Rate</th>
                                <th>Amount</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${data.deliveries.length ? data.deliveries.map(d => `
                                <tr>
                                    <td>${d.date}</td>
                                    <td>${d.bottles}</td>
                                    <td>${window.PureROApp.money(d.rate)}</td>
                                    <td>${window.PureROApp.money(d.amount)}</td>
                                </tr>
                            `).join("") : `<tr><td colspan="4">No deliveries this month.</td></tr>`}
                        </tbody>
                    </table>
                </div>

                <div class="invoice-total">
                    <p><span>Total Bottles</span><strong>${data.bottles}</strong></p>
                    <p><span>Opening Balance</span><strong>${window.PureROApp.money(data.opening)}</strong></p>
                    <p><span>Current Month Bill</span><strong>${window.PureROApp.money(data.bill)}</strong></p>
                    <p><span>Received This Month</span><strong>${window.PureROApp.money(data.received)}</strong></p>
                    <p class="closing"><span>Closing Balance</span><strong>${window.PureROApp.money(data.closing)}</strong></p>
                </div>

                <p style="text-align:center;margin-top:30px">
                    Thank you for your business!
                </p>
            </div>
        `;

        document.getElementById("billActions").hidden = false;
    }

    function init() {
        document.getElementById("billMonth").value = window.PureROApp.currentMonth();
        fillCustomers();

        document.getElementById("generateBillBtn").addEventListener("click", generate);
        document.getElementById("printBillBtn").addEventListener("click", () => window.print());
    }

    window.PureROBillGenerator = { calculateBill, fillCustomers, generate, init };
})();
