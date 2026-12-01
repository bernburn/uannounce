
# UAnnounce

UAnnounce is a school announcement portal based on the Azure project outline. The local version uses React, Node.js, Express, SQLite, and a private folder for attachments. Azure mode uses the same application with Azure SQL Database and Azure Blob Storage.

## Group preview on Vercel

The Vercel configuration builds a static demo with sample announcements and role shortcuts. Demo edits and read status stay in each browser. School sign-in, registration, account management, and uploads are available in the server-backed app.

## Run locally

Install Node.js 24 LTS. Extract the archive and open PowerShell in the folder containing `package.json`.

```powershell
npm.cmd ci
npm.cmd run build
npm.cmd start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Choose a role under **Try a demo account**. Local demo data is stored in `data-demo/` and survives a restart.

Click anywhere on an announcement card to open it. Select the UAnnounce logo to return to the announcements home, use the sidebar toggle in the top bar to hide or show navigation, and select your initials to see your role or sign out.

The server enforces `@ua.edu.ph` for account creation and sign-in. Users can self-register as students. Staff and administrator roles still require an administrator. The four shortcuts use synthetic `@campuswire.test` accounts in local demo mode.

To demonstrate registration locally, choose **Create an account**, enter a fictional `@ua.edu.ph` address, and click **Open demo verification link**. The loopback-only demo shows a link on screen and sends no email. After choosing a name and a separate UAnnounce password, sign in with the new account.

## Demonstrate the main workflow

1. Sign in as **School personnel**. Choose **New announcement** and enter a title, message, category, and priority. Leave the status as **Draft** and save.
2. Find the draft in **Manage posts**. Edit it, attach a PDF, set the status to **Published**, and save.
3. Sign out and sign in as **Student**. Search by the title, open the announcement, and download the attachment. Opening the notice clears its unread indicator.
4. Return to the staff account and change the status to **Archived**. Check the student view again.
5. Use **System administrator → User accounts** to add an account, change its role, or deactivate it.

| Role | Permissions |
| --- | --- |
| System administrator | View notices, manage all posts, delete published posts, and manage accounts |
| School personnel | View notices, manage their own posts, and delete drafts they have never published |
| Teacher | View published notices, download their attachments, and receive in-app notifications |
| Student | View published notices, download their attachments, and receive in-app notifications |

Notifications go to all signed-in roles for active published notices. Opening a notice records a per-account read timestamp. An expiration date closes a notice at the end of that date in Manila. Categories are predefined. Each post accepts one PDF, PNG, or JPEG up to 5 MB. Search and filtering run over the loaded feed, which is suitable for a classroom demo.

## Configure Azure

This deployment path requires an Azure subscription, access to create resources, and a budget-approved hosting plan.

1. Create a Linux Azure App Service with a supported Node.js 24 runtime, an Azure SQL database, and a Storage account. Configure App Service **HTTPS Only**, disable anonymous Blob access at the storage-account level, and restrict SQL connectivity to the application. Use a private attachment container.
2. Apply `schema.azure.sql` with a schema administrator. Give the app's SQL identity access only to the application tables, including `registration_requests`. The app checks the schema on startup and can initialize an empty database if the configured identity has DDL permissions.
3. Configure the following App Service application settings. Keep actual values in Azure settings or use Key Vault references.

   | Setting | Value |
   | --- | --- |
   | `APP_MODE` | `azure` |
   | `APP_ORIGIN` | The full HTTPS site origin with no trailing slash |
   | `SQL_CONNECTION_STRING` | Azure SQL connection string for the app identity with encryption and certificate validation enabled |
   | `BLOB_CONNECTION_STRING` | Storage connection string for the attachment account |
   | `BLOB_CONTAINER` | Private container name, defaults to `attachments` |
   | `INITIAL_ADMIN_EMAIL` | Initial system administrator’s `@ua.edu.ph` email |
   | `INITIAL_ADMIN_PASSWORD` | Unique administrator password of 12–128 characters |
   | `REGISTRATION_EMAIL_CONNECTION_STRING` | Azure Communication Services connection string, required to enable hosted self-registration |
   | `REGISTRATION_SENDER` | Verified MailFrom address configured in Azure Communication Services, required to enable hosted self-registration |
   | `SCM_DO_BUILD_DURING_DEPLOYMENT` | `true` for source ZIP deployment with App Service build automation |

4. Deploy a ZIP with `package.json` at the archive root. The `build:azure` script builds the React client. Set the App Service startup command to `npm start` if the runtime does not start it automatically. Once the first administrator can sign in, remove the bootstrap password from the app settings. Azure mode disables demo accounts and sample notices.
5. Verify `/api/health` and repeat the demo workflow over HTTPS using real test accounts. Confirm the matching SQL record and private Blob exist. Enable the available App Service diagnostics and verify SQL backup and restore settings.
6. For self-registration, link an Email Communication Services domain to your Communication Services resource. Configure both registration settings and test delivery with a school mailbox you control. The link expires after 15 minutes and can create only one account. UAnnounce limits registration attempts per IP and sends at most one outstanding verification link per address. Check email quotas and delivery logs when testing.

[Microsoft Learn deployment guide](https://learn.microsoft.com/en-us/azure/developer/javascript/how-to/deploy-web-app) · [Azure App Service Node.js settings](https://learn.microsoft.com/en-us/azure/app-service/configure-language-nodejs) · [Azure Communication Services email setup](https://learn.microsoft.com/en-us/azure/communication-services/quickstarts/email/send-email)

## Architecture and submission evidence

The browser talks to one Express application. Express serves the built React UI, enforces roles in the API, stores users, announcements, sessions, and read status in SQL, and streams attachments from private storage after checking access.

The local demonstration and the Azure deployment are separate milestones. For the course submission, capture the actual deployed App Service URL, Azure resource group, SQL record, Blob object, user workflows, diagnostics, and recovery settings. The deployment screenshots, manual architecture diagram, final report, and slides depend on the live environment and course requirements.
