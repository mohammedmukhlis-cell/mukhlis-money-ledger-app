# The watcher:a pocket ledger

The watcher is an automated financial tracker for the Kenyan market. It automatically parses M-Pesa and Airtel Money SMS messages to track your income and expenses without manual data entry.

## 📱 Features

-   **Automated Tracking:** Instantly records transactions from SMS.
-   **Dashboard:** View your total balance across M-Pesa, Airtel, and Cash.
-   **Analytics:** Visual graphs for daily/monthly spending and category breakdowns.
-   **Budgeting:** Set monthly limits and track your progress.
-   **Privacy Mode:** Hide your balances with a single tap.
-   **Search & Filter:** Find any transaction instantly.
-   **Export:** Download your data as CSV.
-   **Dark Mode:** Beautiful dark theme support.

## 🛠 Tech Stack

-   **Frontend:** React 19, TypeScript, Vite, Tailwind CSS
-   **Mobile Runtime:** Capacitor 7
-   **State/Storage:** React Hooks + LocalStorage
-   **Performance:** `react-virtuoso` (Virtualization), React Lazy Loading

## 🚀 Getting Started

### Prerequisites

-   Node.js (v18+)
-   Android Studio (for building APKs)
-   Android Device (for testing SMS features)

### Installation

1.  **Install Dependencies:**
    ```bash
    cd realme-app
    npm install
    ```

2.  **Run in Browser (UI Only):**
    ```bash
    npm run dev
    ```
    *Note: SMS features will not work in the browser.*

3.  **Sync with Android:**
    ```bash
    npm run build
    npx cap sync android
    ```

4.  **Run on Device:**
    ```bash
    npx cap open android
    # Then click 'Run' in Android Studio
    ```
    OR via command line (if device connected):
    ```bash
    cd android
    ./gradlew installDebug
    ```

## ⚠️ Permissions

This app requires `READ_SMS` and `RECEIVE_SMS` permissions to function. These are requested at runtime. The app **does not** send your SMS data to any server; all processing happens locally on your device.

## 🤝 Contributing

1.  Fork the repository
2.  Create your feature branch (`git checkout -b feature/amazing-feature`)
3.  Commit your changes (`git commit -m 'Add some amazing feature'`)
4.  Push to the branch (`git push origin feature/amazing-feature`)
5.  Open a Pull Request

## 📄 License

Distributed under the MIT License.
