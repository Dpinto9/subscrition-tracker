# Subscription Tracker API

REST API that keeps track of recurring subscriptions and emails users 7, 5, 2 and 1 days before each renewal, so no charge comes as a surprise.

![Node.js](https://img.shields.io/badge/Node.js-ES%20modules-339933?logo=nodedotjs&logoColor=white)
![Express](https://img.shields.io/badge/Express-4-000000?logo=express&logoColor=white)
![MongoDB](https://img.shields.io/badge/MongoDB-Mongoose%209-47A248?logo=mongodb&logoColor=white)
![Upstash](https://img.shields.io/badge/Upstash-Workflow-00E9A3)

**Contents:** [Overview](#overview) · [How it works](#how-it-works) · [Design decisions](#design-decisions) · [API reference](#api-reference) · [Getting started](#getting-started) · [Project structure](#project-structure) · [Next steps](#next-steps)

## Overview

Subscriptions are easy to start and easy to forget. This API stores them per user, works out when each one renews and starts a background workflow that sends a reminder email as the date gets closer. The workflow stops by itself when the subscription is cancelled.

- **Accounts:** sign-up and sign-in with JWT, passwords hashed with bcrypt.
- **Subscriptions:** create, read, update, cancel and delete. Each user can only reach their own.
- **Renewals:** the date is calculated from the billing cycle when it isn't given. One endpoint lists what renews in the next 7 days.
- **Reminders:** four emails per renewal, each with its own template.
- **Protection:** rate limiting, bot detection and common attack filtering with Arcjet.

## How it works

```mermaid
sequenceDiagram
    actor User
    participant API as Express API
    participant DB as MongoDB
    participant WF as Upstash Workflow
    participant Mail as Nodemailer

    User->>API: POST /subscriptions
    API->>DB: Save, with the renewal date
    API->>WF: Start the reminder workflow
    API-->>User: 201 Created
    loop 7, 5, 2 and 1 days before
        WF->>WF: Sleep until the reminder date
        WF->>API: Wake up
        API->>DB: Is it still active?
        alt active
            API->>Mail: Send the reminder
        else cancelled or deleted
            API-->>WF: Stop
        end
    end
```

Every request goes through the same path: Arcjet, then the route, then `authorize` (on private routes), then the controller. Errors end in a single middleware.

## Design decisions

**A durable workflow instead of a daily cron job.** A cron job would scan every subscription every day and need its own record of what was already sent. With Upstash Workflow each subscription has its own timeline: it sleeps for days without using any server time and continues where it stopped, even after a deploy.

**The status is checked after each sleep.** A workflow keeps the result of the steps it has already run, so the subscription read at the start can be weeks old. The status is read again in its own step before each email.

**Ownership is part of the query.** Subscriptions are looked up by id *and* user. Someone else's subscription gives a `404`, the same answer as one that doesn't exist, so the API never confirms which ids are real.

**The password hash can't leave by accident.** It is excluded from queries by default and removed when a user is turned into JSON. Sign-in is the only place that asks for it.

**Sign-up runs in a transaction.** The account and its token are created together or not at all.

## API reference

Base path: `/api/v1`. Private routes need the header `Authorization: Bearer <token>`.

### Auth

| Method | Route | Description |
|---|---|---|
| `POST` | `/auth/sign-up` | Create an account. Returns the user and a token |
| `POST` | `/auth/sign-in` | Returns the user and a token |
| `POST` | `/auth/sign-out` | Confirms the sign-out. The client discards the token |

### Users

| Method | Route | Private | Description |
|---|---|:---:|---|
| `POST` | `/users` | | Create a user |
| `GET` | `/users/:id` | ✓ | Your own account |
| `PUT` | `/users/:id` | ✓ | Change name, email or password |
| `DELETE` | `/users/:id` | ✓ | Delete your account |

### Subscriptions

| Method | Route | Private | Description |
|---|---|:---:|---|
| `GET` | `/subscriptions` | ✓ | Your subscriptions |
| `POST` | `/subscriptions` | ✓ | Create one and schedule its reminders |
| `GET` | `/subscriptions/upcoming-renewals` | ✓ | Active ones that renew in the next 7 days |
| `GET` | `/subscriptions/user/:id` | ✓ | The same list, by user id |
| `GET` | `/subscriptions/:id` | ✓ | One subscription |
| `PUT` | `/subscriptions/:id` | ✓ | Update it |
| `PUT` | `/subscriptions/:id/cancel` | ✓ | Cancel it and stop the reminders |
| `DELETE` | `/subscriptions/:id` | ✓ | Delete it |

`POST /workflows/subscription/reminder` is called by Upstash, not by clients.

<details>
<summary><strong>Example: create a subscription</strong></summary>

```http
POST /api/v1/subscriptions
Authorization: Bearer <token>
Content-Type: application/json

{
  "name": "Music streaming",
  "price": 10.99,
  "currency": "EUR",
  "frequency": "monthly",
  "category": "entertainment",
  "paymentMethod": "Credit card",
  "startDate": "2026-01-20"
}
```

| Field | Accepted values |
|---|---|
| `currency` | `USD`, `EUR` (default), `GBP`, `INR`, `JPY` |
| `frequency` | `daily`, `weekly`, `monthly`, `yearly` |
| `category` | `entertainment`, `productivity`, `education`, `health`, `other` |
| `startDate` | Today or earlier |
| `renewalDate` | Optional. Calculated as 1, 7, 30 or 365 days after `startDate` |

</details>

Errors share one shape:

```json
{ "success": false, "error": "Subscription not found" }
```

## Getting started

You need Node.js 20 or later, a MongoDB **replica set** (MongoDB Atlas already is one; transactions need it), and accounts on [Upstash](https://upstash.com) and [Arcjet](https://arcjet.com).

```bash
git clone https://github.com/Dpinto9/subscrition-tracker.git
cd subscrition-tracker
npm install
cp .env.example .env.development.local
npm run dev
```

The file name follows `NODE_ENV`: `.env.development.local` in development, `.env.production.local` in production.

| Variable | Purpose |
|---|---|
| `PORT` | Port of the API |
| `SERVER_URL` | Public address of the API, which Upstash calls back |
| `DB_URI` | MongoDB connection string |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing key and lifetime, for example `1d` |
| `ARJECT_KEY`, `ARJECT_ENV` | Arcjet key and environment |
| `QSTASH_URL`, `QSTASH_TOKEN` | Upstash Workflow credentials |
| `EMAIL`, `EMAIL_PASSWORD` | Gmail account and [app password](https://support.google.com/accounts/answer/185833) that send the reminders |

To run the workflow on your computer, start the local QStash server with `npx @upstash/qstash-cli dev` and copy the URL and token it prints.

> Test with Postman. Bot detection is on in development too, and it blocks most other command line clients.

## Project structure

```
├── app.js            Express app: middleware and routes
├── config/           Environment, Arcjet, Upstash and Nodemailer clients
├── controllers/      Auth, users, subscriptions and the reminder workflow
├── database/         MongoDB connection
├── middleware/       Authorization, Arcjet and error handling
├── models/           User and subscription schemas
├── routes/           Endpoints
└── utils/            Email templates and sending
```

## Next steps

- Move `renewalDate` forward after each renewal and start the next cycle of reminders.
- Use calendar months for renewals instead of a fixed 30 days.
- Verify the Upstash signature on the workflow endpoint.
- Add automated tests for authorization and for the workflow.
