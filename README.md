# LaunchMate AI — Homepage Starter

This is the first public-facing homepage prototype for LaunchMate AI.

## What's included

- `index.html` — page structure and content
- `styles.css` — responsive blue-and-white design
- `script.js` — mobile navigation and current footer year

## Important: this is a frontend prototype

This starter does **not** yet include:
- User registration or login
- A database
- AI API integration
- Real subscription billing
- A working customer dashboard

The pricing and product features are previews only. Do not advertise them as live functionality until they have been implemented and tested.

## Run it on your computer

### Option 1: Open the file

1. Download and unzip the project.
2. Open the `launchmate-ai-starter` folder.
3. Double-click `index.html`.
4. It should open in your browser.

### Option 2: Use Visual Studio Code

1. Install Visual Studio Code: https://code.visualstudio.com/
2. Open the project folder in VS Code.
3. Install the "Live Server" extension if you want automatic browser refresh.
4. Right-click `index.html`.
5. Select **Open with Live Server**.

## Before publishing

1. Replace the example contact address `hello@yourdomain.example` in `index.html` with a real contact address, or change the contact button.
2. Review the sample pricing. These are illustrative prices, not active subscriptions.
3. Confirm that all product claims accurately describe what is available.
4. Test the page on a phone and desktop.
5. Keep private keys and API credentials out of HTML, CSS, and browser JavaScript.

## Deploy to Cloudflare Pages (Direct Upload)

1. Create or sign in to your Cloudflare account.
2. Open **Workers & Pages**.
3. Choose **Create application** → **Pages** → **Upload assets** (wording may vary).
4. Give the project a name such as `launchmate-ai`.
5. Upload the project files: `index.html`, `styles.css`, and `script.js`.
   - If the interface requests a folder, upload the unzipped project folder contents.
   - Make sure `index.html` is at the top level, not hidden inside another nested folder.
6. Deploy.
7. Cloudflare will provide a temporary `*.pages.dev` address.
8. Open that address and test every section and navigation link.

You can also deploy from a GitHub repository using Cloudflare Pages. For ongoing development, Git integration is usually more convenient because you can push updates to GitHub and have Cloudflare deploy them.

Official guide: https://developers.cloudflare.com/pages/get-started/

## Suggested next development stages

1. Build the dashboard interface.
2. Add Supabase authentication.
3. Create database tables for user profiles, businesses, FAQs, products, and inquiries.
4. Configure database access policies so each user can only access their own data.
5. Add a secure server-side endpoint for AI requests.
6. Add subscription billing only after validating the product.

## Security reminders

- Never put an AI provider API key in frontend code.
- Do not store passwords yourself; use a trusted authentication provider.
- Enable row-level security for customer data.
Testing Cloudflare GitHub integration.
- Use fictional sample customer data while developing.
- Ask for explicit permission before connecting social media accounts or importing messages.
