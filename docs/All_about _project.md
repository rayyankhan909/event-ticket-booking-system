OnShow – Complete Project History, Product Design & Technical Architecture
Incubyte Event Ticket Booking System | Project documentation | December 2026








upwork.com


1. Project introduction
Project name: OnShow

Tagline: Discover. Book. Experience.

Original project: Event Ticket Booking System (Incubyte Assessment)

OnShow is an event discovery and ticket booking platform designed to make discovering, hosting, managing, and booking events simple.

The idea is to create a platform where people can discover events happening around them or in different locations, view event information, book tickets, and manage their bookings.

At the same time, event hosts should be able to publish their own events, while platform administrators manage the overall platform.

We chose the name OnShow because it communicates the idea of events, entertainment, experiences, and things happening.
Our mission
Our mission is to build a simple, reliable, and scalable event platform that connects event organizers with people looking for experiences.

We want to make three things easy:
1. Discover: Help people find events that match their interests.
2. Book: Make the ticket-booking process straightforward and reliable.
3. Experience: Help users access and manage their booked events without confusion.
The goal is not simply to create a website with event cards and booking buttons. The goal is to build a properly structured software product with reliable booking operations, maintainable code, secure access, and room for future expansion.
Main user groups
We identified three important roles:
Role	Responsibility
USER	Discover events, book tickets, manage bookings and host events
ADMIN	Manage the overall platform and its events and bookings
Event host	A logged-in USER who creates and manages their own events

An important design decision was that event hosting should not require a separate organizer approval process.

A normal logged-in user can select Host Your Event / List Your Event, open the event-hosting page, enter the event details, and publish an event.

The ADMIN role remains separate and has platform-wide administrative permissions.

2. How we designed the application
We divided the application into two major experiences:
- Customer-facing application.
- Administrative application.
Both use the same backend and database.

The reason for this separation is that customers and administrators have different responsibilities.

Customers need an experience focused on discovering and booking events. Administrators need a management-oriented interface with event, booking, and seat-management functionality.
Customer-facing pages






















18














The customer application was planned around these six routes:
Page	Route	Purpose
Home	/	Introduce OnShow and display featured events
Explore Events	/events	Discover and search events
Event Details	/events/:id	Show complete event information
Booking	/events/:id/book	Select ticket quantity and book
Payment	/payment/:bookingId	Handle the payment stage
My Tickets	/my-tickets	View personal bookings and tickets

2.1 Home page
The home page is the first impression of OnShow.

Its purpose is to help visitors understand the platform and quickly discover interesting events.

The planned design direction includes:
- A prominent hero section.
- Clear headline and call to action.
- Event discovery/search entry point.
- Featured and upcoming events.
- Event categories.
- Navigation to event discovery and hosting.
Why this design?

Users should not have to search through multiple pages to understand what the platform offers. The homepage should immediately communicate the product's purpose.
2.2 Explore Events page
This page is responsible for event discovery.

Its planned functionality includes:
- Displaying available events.
- Searching by event information.
- Filtering events.
- Displaying event cards.
- Navigating to event details.
We also identified that searching should have its own backend endpoint:

GET /api/events/search

This is important because searching is a distinct operation, rather than simply relying on the general event-listing endpoint.
2.3 Event Details page
This page gives users the information needed to decide whether to book an event.

It should present relevant information such as:
- Event title.
- Description.
- Category.
- Date and time.
- Location.
- Ticket price.
- Available seats.
- Event imagery.
- Booking action.
The objective is to give users enough information before asking them to book.
2.4 Booking page
The booking page handles ticket selection.

The important requirement is that the user should not be able to book zero or negative tickets.

We decided to validate ticket quantities at the backend as well as through the frontend.

The booking request uses:
{
  "tickets": 2
}


The backend must reject invalid values rather than trusting frontend validation.
2.5 Payment page
The payment stage was included in the customer journey.

It is intended to sit between booking and accessing the user's tickets.

The important architectural consideration is that a booking and a successful payment are not automatically the same thing.

A production payment implementation would need a payment gateway, transaction verification, webhook handling, and appropriate booking/payment status management.

The payment integration is a future implementation consideration, not something we should claim is already operational.
2.6 My Tickets page
This page gives users access to their own bookings.

The design principle is that users should only be able to view and manage bookings belonging to their account.

This requires backend ownership checks, not merely hiding another user's bookings in the frontend.

Administrative pages






















15











The administrative side has six planned routes:
Page	Route	Purpose
Admin Dashboard	/admin	Overall platform overview
Manage Events	/admin/events	View and manage events
Create Event	/admin/events/new	Create a new event
Edit Event	/admin/events/:id/edit	Update event information
Manage Bookings	/admin/bookings	View and manage bookings
Manage Seats	/admin/events/:id/seats	Manage event seat availability

2.7 Admin Dashboard
The dashboard is intended to give administrators a centralized overview.

It can eventually display:
- Total events.
- Total bookings.
- Upcoming events.
- Booking activity.
- Event-management shortcuts.
The dashboard is different from the customer homepage because its purpose is operational management rather than event discovery.
2.8 Manage Events
Administrators need to see the events available on the platform and perform management operations.

This includes viewing, editing, and managing event records.
2.9 Create and Edit Event
These pages provide the administrative event-management workflow.

They should use consistent forms and validation so that creating and editing an event do not become two completely different experiences.
2.10 Manage Bookings
This page provides an administrative view of bookings across the platform.

Access must be protected by backend authorization.
2.11 Manage Seats
This page handles the available seat inventory for events.

The important requirement is that seat availability must remain accurate when multiple people attempt to book tickets simultaneously.

3. Event hosting – an important design decision
One of the important changes during our discussions was simplifying the event-hosting process.

Initially, we discussed the distinction between regular users, organizers, and administrators.

We ultimately chose a simpler approach:
Final event-hosting workflow
1. USER logs into OnShow.
2. USER selects Host Your Event / List Your Event.
3. The event-hosting page opens.
4. User fills in event information.
5. Backend validates the information.
6. Event is created and associated with its creator.
7. User is shown the created event details.

Final decision
No organizer application, verification, pending status, or administrator approval is required.

We also discussed how event-hosting permissions should work.
- A regular user can create an event.
- A user should manage only their own events and related sales information.
- An administrator has separate platform-wide permissions.
- A user should not receive administrator privileges merely because they host an event.
Why did we choose this?

We wanted to avoid unnecessary complexity.

A separate organizer approval system would require additional statuses, approval endpoints, administrative workflows, and database relationships.

For the current project, direct event creation is sufficient.

The backend still needs to verify the logged-in user and the ownership of the event before allowing modifications.

The host-event page should follow the supplied visual reference, and after successfully creating an event, the user should see its details.

4. Technology stack and why we selected it
This was one of the most important parts of the project.

We did not select technologies simply because they were popular. We considered the project requirements, development complexity, maintainability, testing, future compatibility, and the technologies we could work with effectively.
Final selected technology stack
Frontend










React 18

Component-based frontend development












Vite

Frontend development and build tool












Tailwind CSS 4

Utility-first styling and responsive layouts












JavaScript

Frontend programming language


React Router 7 · Axios

Backend










Python 3.10

Backend programming language












FastAPI

REST API development



Database and ORM










PostgreSQL 18

Relational database


SQLAlchemy 2 · Psycopg 3 · Alembic

Security

JWT HS256 · Argon2

Testing

Pytest · HTTPX · Vitest · React Testing Library

Development tools

Git · GitHub · Swagger/OpenAPI

4.1 Frontend choices
React 18
Why React?

OnShow has multiple pages with reusable components.

For example, the same event card can be displayed on the homepage and event discovery page.

React allows us to divide the interface into reusable components instead of writing the same interface repeatedly.

Other options we considered:
Technology	Comparison
React	Flexible component-based UI; selected
Angular	More opinionated and comprehensive framework
Vue	Lightweight and approachable alternative
Plain HTML/CSS/JS	Suitable for simpler static websites, but less convenient for this application

React was a suitable balance between flexibility, ecosystem support, and maintainability.

Future compatibility: React supports reusable component architecture, integration with REST APIs, and a broad ecosystem. We can introduce TypeScript later without replacing the entire application.
Vite
Vite handles frontend development and production builds.

We selected it because it offers a relatively simple development experience and fast development-server startup.

Alternatives:
- Create React App.
- Webpack-based configurations.
- Next.js.
Next.js would be worth considering if server-side rendering, SEO-focused rendering, or server-side application functionality becomes a major requirement.

For the current React single-page application, Vite is sufficient.
Tailwind CSS 4
We selected Tailwind because it allows styling directly through utility classes.

Benefits:
- Faster development.
- Consistent spacing.
- Responsive layouts.
- Reusable design patterns.
- Less need to maintain large custom CSS files.
Alternatives include Bootstrap, Material UI, and plain CSS.

We preferred Tailwind because it provides more control over the visual design without requiring us to adopt a predefined component appearance.
React Router 7
The application has separate customer and administrative routes.

React Router provides navigation between these pages without requiring a full browser reload for every route.
Axios
Axios handles communication between React and FastAPI.

It can centralize API configuration, authorization headers, and error handling.

4.2 Backend choices
Python 3.10 and FastAPI
We selected FastAPI to build the backend REST API.

Reasons:
1. Python is readable and approachable.
2. FastAPI supports automatic request validation through Pydantic.
3. It automatically generates OpenAPI documentation.
4. It supports asynchronous endpoints.
5. It integrates with SQLAlchemy and PostgreSQL.
Alternatives:
Backend technology	Why it was an alternative
Django	Full-featured framework with built-in ORM and admin capabilities
Flask	Lightweight framework with fewer built-in conventions
Spring Boot	Strong Java ecosystem and enterprise-oriented backend development
Node.js + Express	JavaScript-based backend development
FastAPI	Selected for straightforward APIs, validation, and documentation

Why not Spring Boot?

Spring Boot would also be a technically valid choice, especially for a Java-based enterprise application.

However, we chose Python and FastAPI for this particular project because it allows us to implement the required APIs and testing workflow with less framework configuration.

This is a project-specific decision, not a claim that FastAPI is universally better than Spring Boot.

Future compatibility: FastAPI exposes standard HTTP APIs and OpenAPI specifications. A future frontend or mobile application can consume the same APIs without depending on Python internally.

One important consideration: Python 3.10 is a supported choice for the selected stack, but it is not a reason to remain on an older runtime forever. A future upgrade should be planned against the compatibility of FastAPI, SQLAlchemy, dependencies, and deployment environments.

4.3 PostgreSQL
We selected PostgreSQL 18 as our primary database.

This was a particularly important decision because ticket booking is a data-consistency problem.

Imagine:

An event has only two tickets remaining.

Three users attempt to book those tickets at almost the same time.

Without proper database protection, the application might accidentally sell more tickets than are available.

PostgreSQL provides transactions and row-level locking to protect this operation.

Why PostgreSQL?
- ACID transactions.
- Relational data modelling.
- Foreign keys and constraints.
- Row-level locking.
- Strong SQL support.
- Indexing.
- JSON support when required.
- Mature ecosystem.
Alternatives:
Database	Why we did not select it
MySQL	Also a valid relational database; PostgreSQL offers the features we wanted
SQLite	Convenient for local development and small applications, but not our chosen production database
MongoDB	Document-oriented; less natural for our relational booking and inventory requirements

We chose PostgreSQL because events, users, bookings, and seat inventory have clear relationships.
SQLAlchemy 2
SQLAlchemy acts as the ORM between Python and PostgreSQL.

It allows us to work with database entities using Python while retaining control over SQL queries and transactions.
Psycopg 3
Psycopg is the PostgreSQL database driver.

It allows the Python backend to communicate with PostgreSQL.
Alembic
Alembic manages database schema migrations.

For example, if we add a column to the events table in the future, a migration can apply that change in a controlled and versioned manner.

This is important for future compatibility because database changes should not depend on manually modifying tables on every machine.

4.4 Security technologies
JWT HS256
JWT is used for authentication between the frontend and backend.

After successful login, the backend issues a token.

The frontend sends that token when accessing protected endpoints.
Argon2
Argon2 is used for password hashing.

Passwords should not be stored as readable plain text.

Hashing protects the stored password representation, even if database credentials are compromised.

JWT authentication and backend role/ownership checks serve different purposes:
- Authentication answers: Who is making the request?
- Authorization answers: Is this person allowed to perform this operation?
Both are necessary.

5. Why we chose a modular monolith instead of microservices
This was one of the biggest system-design discussions we had.

You specifically raised an important concern:

We have six customer-facing pages and six administrative pages. What happens when multiple people use them simultaneously? Will the CPU or RAM get exhausted? What if the database receives too many requests? What if the machine fails?

You also asked why we should not use microservices from the beginning.

Let's document the decision.
Our chosen architecture
OnShow architecture
Customer React application

Home · Explore · Details · Booking · Tickets

Admin React interface

Dashboard · Events · Bookings · Seats

HTTP REST APIs

FastAPI – Modular Monolith
Authentication


Events


Search


Bookings


Admin



Separate logical modules, one deployable backend application


PostgreSQL 18

Users · Events · Bookings · Seat inventory


What is a modular monolith?
A monolith means the backend is deployed as one application.

Modular means the application is internally divided into separate responsibilities.

For OnShow, we have:
- Authentication module.
- Events module.
- Search module.
- Bookings module.
- Admin module.
They share the same backend deployment and PostgreSQL database.

The modules should have clear responsibilities rather than becoming one large file containing everything.
Why not microservices?
Microservices would mean separating these responsibilities into independently deployed services.

For example:
- Authentication service.
- Event service.
- Booking service.
- Payment service.
- Notification service.
This can be useful for large systems, but it introduces additional engineering responsibilities.
Consideration	Modular monolith	Microservices
Initial development	Simpler	More complex
Deployment	One application	Multiple services
Testing	Easier integration testing	Distributed testing
Database transactions	Easier shared transactions	More complicated across services
Infrastructure	Less infrastructure	More infrastructure
Independent scaling	Limited	Better
Team requirements	Smaller team friendly	More operational coordination

Our current application does not need the additional complexity of independently deployed services.

More importantly, booking requires strong consistency.

A booking operation must check availability, create a booking, and reduce available seats as one database transaction.

A modular monolith makes this easier to manage.

Our decision: Start with a modular monolith. Do not introduce microservices just because the application has multiple pages or modules.

We can separate modules later if actual business and performance requirements justify it.

6. How we prevent overbooking
This was another important technical design discussion.

We cannot simply check available seats and then insert a booking.

Consider:
- Available seats: 5.
- User A requests 4.
- User B requests 4.
Both requests could read the same available quantity before either updates it.

That can result in overbooking.
Our selected solution: Database transaction and row locking
We decided to use PostgreSQL transactions with SELECT FOR UPDATE.

The process is:
1. Start a database transaction.
2. Lock the relevant event/seat inventory row using SELECT FOR UPDATE.
3. Read the current available seat quantity.
4. Check whether enough seats are available.
5. Create the booking.
6. Deduct the booked quantity.
7. Commit the transaction.

The second concurrent booking request must wait for the lock to be released and then read the updated inventory.

This prevents both requests from independently selling the same seats.

We also selected a database constraint:

available_seats CHECK (...)

The exact constraint should ensure that available seats cannot become negative.
Price snapshot
We also discussed storing the ticket price at the time of booking.

Why?

Suppose an event costs ₹500 today.

A user books two tickets.

Tomorrow, the host changes the event price to ₹700.

The original booking should still represent the amount agreed upon when the booking was made.

Therefore, the booking should store its own price snapshot instead of relying only on the current event price.
Other database decisions
- Use UTC timestamps with TIMESTAMPTZ.
- Use foreign keys to maintain relationships.
- Use RESTRICT for relevant deletes to prevent accidental deletion of referenced records.
- Keep booking and seat updates inside a transaction.
- Block event deletion when existing bookings would make deletion unsafe.
These decisions make the booking system more reliable.

7. Database design and important business rules
We designed the data layer around the core entities of the application.

The main entities are:
Entity	Responsibility
User	Stores user account information and role
Event	Stores event information and creator relationship
Booking	Stores ticket booking information
Seat inventory	Tracks available event tickets/seats

The exact final schema should follow the implemented SQLAlchemy models and migrations.
Important business rules
These are decisions we established during the discussions:
1. Users must authenticate before booking.
2. Only authorized administrators can access administrative operations.
3. Users can create events without administrator approval.
4. Event hosts should only manage their own events.
5. Users should only access their own bookings.
6. Ticket quantity must be a positive integer.
7. Booking and seat deduction must be atomic.
8. The booking should retain the original ticket price.
9. Event deletion must be blocked when existing bookings prevent safe deletion.
10. Available seats must never become negative.
Event categories
We also identified the category values that should be accepted by the backend:
- concert
- conference
- sports
- theatre
These should be treated as controlled values rather than accepting arbitrary category strings.
API design decisions
We discussed keeping API contracts explicit and consistent.

Examples:
Operation	Endpoint	Purpose
Search events	GET /api/events/search	Search available events
Create booking	Booking endpoint	Book tickets
Add seats	Seat-management endpoint	Add event capacity

Two request formats were specifically clarified:

Booking:
{
  "tickets": 2
}


Adding seats:
{
  "seats": 50
}


Strict validation
An important detail we discussed was Python's type handling.

A normal integer validation can sometimes behave differently from what we expect because Python treats Boolean values as a subclass of integers.

Therefore, the booking quantity should use strict integer validation.

The expected behavior:
Input	Expected result
2	Accept
1	Accept
0	Reject
-2	Reject
2.5	Reject
"""2"""	Reject
true	Reject

The Pydantic validation requirement is equivalent to:
StrictInt = Truege = 1



This is an important example of why backend validation must be more rigorous than simply checking the input field in React.

8. Development and testing strategy
We decided that development should follow Test-Driven Development (TDD).

This is particularly important because the assessment emphasizes software quality, clean code, and testing.
Red – Green – Refactor
RED
Write a failing test

Write a test for the expected behavior before implementing the functionality.Example: Booking 0 tickets must fail.

GREEN
Implement the minimum solution

Write the implementation required to make the test pass.Example: Add positive-integer validation.

REFACTOR
Improve the implementation

Improve readability, structure, duplication, and maintainability without breaking the tests.
The expected development cycle is:
1. Understand a requirement.
2. Write the failing test.
3. Run the test and confirm RED.
4. Implement the functionality.
5. Run the test and confirm GREEN.
6. Refactor.
7. Run the relevant test suite again.
8. Commit the completed change.
Testing technologies
Technology	Responsibility
Pytest	Backend testing
HTTPX	Testing FastAPI HTTP endpoints
Vitest	Frontend testing
React Testing Library	Testing React components and user interactions

We selected different testing tools for frontend and backend because they serve different environments.
What should we test?
Backend:
- User registration.
- Login and authentication.
- Authorization.
- Event creation.
- Event editing.
- Event search.
- Invalid event categories.
- Booking validation.
- Seat availability.
- Concurrent bookings.
- Cancellation.
- Event deletion restrictions.
Frontend:
- Page rendering.
- Navigation.
- Event cards.
- Search interactions.
- Booking forms.
- Authentication-dependent UI.
- Error messages.
- Admin access behavior.
We should not consider a feature complete just because it works in the browser. Its backend behavior and important edge cases should also be tested.

9. Git and GitHub workflow
We established Git as the version-control system and GitHub as the remote repository.

Repository: rayyankhan909/event-ticket-booking-system

The repository structure includes:
event-ticket-booking-system/
│
├── backend/
│
├── frontend/
│
├── docs/
│
├── prompts/
│
├── README.md
│
└── .gitignore


The project was initialized with:
git init -b main


The initial architecture and technology-stack documentation was committed and pushed successfully.
Initial commit pushed
9afa04f
docs: add initial project architecture and tech stack


The full commit was:
9afa04f5d477e98d1fabba75562b4b31f552a239


Our Git workflow
We decided to avoid accumulating large changes in a single commit.

Instead, each meaningful development milestone should have a descriptive commit.

Examples of suitable commit messages:
test: add booking validation tests

feat: implement event search endpoint

fix: prevent event overbooking

refactor: separate booking service logic

test: add event ownership authorization tests


The general process:
git status

git add .

git commit -m "descriptive message"

git push origin main


We should inspect git status before committing, rather than blindly adding everything.

The assessment PDF was intentionally kept out of GitHub.

10. Questions we raised during system design
These are the major questions from our discussions, grouped by subject.
Architecture and scalability
1. We have six customer pages and an admin panel. Should we use one application or multiple applications?
2. Why should we use a monolith instead of microservices?
3. What happens if multiple users access the application simultaneously?
4. What happens when CPU or RAM is exhausted?
5. What if the database receives too many requests?
6. What happens if the server machine crashes?
7. How can we scale without creating additional problems?
8. Why not start with microservices if we may need them in the future?
9. How do we keep the application maintainable as it grows?
Database and booking
10. How do we prevent two users from booking the same remaining seats?
11. How should available seats be updated?
12. Should the booking preserve the ticket price at booking time?
13. What happens if an event has existing bookings and someone tries to delete it?
14. How do we prevent invalid ticket quantities?
15. How should we handle relationships between users, events, and bookings?
Roles and permissions
16. Should event organizers need administrator approval?
17. Should a normal user be able to create an event?
18. Should an event host have access to every event or only their own?
19. What is the difference between an ADMIN and an event host?
20. How should we protect administrative APIs?
Frontend and user experience
21. Why should customer pages and administrative pages have different experiences?
22. How should the event-hosting page be designed?
23. What should happen after successfully creating an event?
24. How should the booking and payment journey work?
25. How can the application remain simple for users while supporting more functionality?
These questions were useful because they helped us move beyond merely building pages and start thinking about the actual behavior of a software system.

11. Problems and errors encountered during development
An important part of this project is documenting the problems we faced rather than pretending development was completely smooth.

The following are the issues I can substantiate from our recorded discussions.
11.1 Git initialization and repository management
Problem: After the initial Git commit and push, git status showed unexpected untracked files.

One of them was a strange filename containing terminal/control characters.

Why it happened: The filename was associated with terminal control characters accidentally being interpreted as part of a filename.

Resolution approach:
- Inspect the filename carefully.
- Identify the exact unwanted file.
- Remove only that file.
- Preserve README, .gitignore, and project files.
- Keep the assessment PDF outside the GitHub repository.
This also taught us why checking Git status is important.
11.2 PostgreSQL PATH configuration
Problem: PostgreSQL was installed, but its command-line executable was not initially available through the normal terminal PATH.

Environment details:
- PostgreSQL service: postgresql-x64-18
- PostgreSQL version: 18.6
- Executable location:
C:\Program Files\PostgreSQL\18\bin\psql.exe


Resolution: We identified the PostgreSQL installation path and the executable location so the database could be accessed through the command line.

The important lesson is that installing software and configuring its command-line accessibility are two different things.
11.3 Database service management
We also checked the PostgreSQL Windows service and confirmed that the service was running.

This matters because a backend cannot connect to a local database if the database service itself is stopped.
11.4 API request validation
We clarified several potentially problematic input cases.

For example, a booking API should not accidentally accept:
- Decimal ticket quantities.
- String ticket quantities.
- Boolean values.
- Zero or negative quantities.
The solution was to use strict integer validation with a minimum value of one.
11.5 API endpoint design
We specifically clarified that event search should have its own endpoint:
GET /api/events/search


This prevents the intended API contract from being replaced with an unrelated generic filtering-only approach.
11.6 Event deletion behavior
We made an explicit decision that an event with existing bookings should not be deleted.

This avoids breaking booking references and preserving inconsistent records.

The database relationship and backend business rules must work together to enforce this.
11.7 Frontend and backend development servers
We established separate local development commands:

Backend:
cd backend

uvicorn app.main:app --reload --port 8000


Frontend:
cd frontend

npm run dev


The frontend was expected at:
http://localhost:5173


The backend Swagger documentation was available at:
http://localhost:8000/docs


These are the recorded development commands and addresses, not a claim that every possible runtime issue has already been resolved.
Important accuracy note
I can verify the Git unexpected filename, PostgreSQL command-line PATH issue, service setup, and the API contract/validation clarifications from our recorded project history.

I do not have sufficient evidence to claim that we encountered specific Python dependency conflicts, CORS errors, npm installation failures, JWT bugs, or failing test traces. Those should not be added to the project's error history as though they actually happened.

12. Scalability and future compatibility
We discussed an important concern: what if OnShow becomes popular and thousands of people start using it?

The answer is not to introduce every scaling technology immediately.

We should scale according to actual requirements.
Stage 1 – Current architecture
Selected architecture
- React frontend.
- FastAPI modular monolith.
- PostgreSQL.
- Database transactions.
- Row-level locking.
- Database connection pooling.
- Proper indexing.
- Automated tests.
This is sufficient as the starting architecture.
Stage 2 – Increasing traffic
When traffic increases, we can consider:
- Multiple backend instances.
- Load balancer.
- Better database connection-pool configuration.
- Query optimization.
- Additional database indexes.
- Caching frequently requested event information.
Redis could be introduced for caching where it provides measurable benefits.
Stage 3 – Larger platform
If the application grows substantially:
- Background job processing.
- Message queues.
- Separate worker processes.
- Database read replicas.
- Automated backups.
- Monitoring and alerting.
- Improved deployment infrastructure.
For example, sending confirmation emails should eventually be handled asynchronously rather than making the booking request wait for an email provider.
Stage 4 – Independent services
If booking, payments, search, or notifications develop significantly different scaling and operational requirements, we can consider separating those modules into independent services.

This should be based on real requirements, not assumptions.
How we handle infrastructure failures
Potential problem	Possible solution
High CPU usage	Profile code and scale backend instances
High RAM usage	Investigate memory consumption and optimize processes
Too many database connections	Connection pooling and controlled concurrency
Slow database queries	Indexing and query optimization
Server failure	Multiple instances and automated recovery
Database failure	Backups, recovery procedures, replication
High read traffic	Caching and read replicas
Slow background operations	Workers and queues

One important distinction: multiple backend instances do not automatically solve database overload. Database capacity and connection limits must also be managed.

Similarly, database replication is not a replacement for backups.

13. How OnShow can improve and expand in the future
These are potential improvements, not features we should claim are already implemented.










1. Digital tickets and QR codes

Generate unique tickets with QR codes and support event entry verification.













2. Real payment gateway

Integrate a payment provider, payment verification, webhooks, refunds, and payment history.













3. Event host analytics

Show hosts their ticket sales, bookings, revenue, and event performance.













4. Personalized recommendations

Recommend events based on user interests, location, and previous activity.













5. Mobile application

Build Android and iOS applications using the existing REST API.













6. Notifications

Email, booking confirmations, reminders, cancellations, and event updates.













7. Location-based discovery

Help users discover nearby events and explore events by city or location.



Other possible business expansions
- Multiple ticket categories such as VIP, premium, and general admission.
- Discount codes and promotional campaigns.
- Waiting lists for sold-out events.
- Event reviews and ratings.
- Event check-in and attendance management.
- Recurring events.
- Refund and cancellation workflows.
- Multi-language support.
- Advanced organizer reporting.
We should prioritize these based on user demand and actual business needs.

14. Future technical compatibility
We intentionally chose technologies that communicate through standard interfaces and can evolve independently.
Current technology	Future possibility
React 18	TypeScript adoption, React upgrades
Vite	Next.js if SSR/SEO needs justify it
JavaScript	Gradual TypeScript migration
FastAPI	Independent services if necessary
PostgreSQL	Replication and managed database services
SQLAlchemy	Future schema and database evolution
JWT	Improved token lifecycle and identity integration
Axios	Alternative HTTP clients if needed
REST API	Mobile applications and third-party integrations
Pytest/Vitest	Expanded integration and end-to-end testing

The important point is that we should avoid unnecessary coupling.

For example, the frontend should communicate with the backend through APIs rather than directly depending on database implementation details.

This allows us to change backend internals without rebuilding the entire frontend.

15. Current project status
Based on the latest project discussions available to me:
OnShow project status
Project architecture
Decided

Modular monolith, separate customer/admin experiences, PostgreSQL.

Technology selection
Decided

React, Vite, Tailwind, FastAPI, PostgreSQL and testing tools.

Initial GitHub setup
Completed

Initial architecture commit pushed to main.

Database environment
Configured

PostgreSQL 18.6 service and command-line location identified.

API and business rules
Specified

Booking validation, ownership, seat consistency, event deletion, search contracts.

Page designs
In progress

Customer, admin, and event-hosting experiences defined and being developed.

Production deployment
Future

Scalability, hosting, monitoring, and recovery remain future considerations.

This status reflects documented decisions and setup, not a verified audit of every current source file or test.

16. What makes this project technically meaningful?
There are several important engineering concepts demonstrated by OnShow.
Engineering concept	Where we apply it
Separation of concerns	Backend modules
Reusability	React components
Authentication	JWT
Authorization	User/admin/ownership checks
Database consistency	PostgreSQL transactions
Concurrency control	SELECT FOR UPDATE
Data integrity	Constraints and foreign keys
Maintainability	SQLAlchemy and modular architecture
Schema evolution	Alembic
Test-driven development	Red-Green-Refactor
API documentation	OpenAPI/Swagger
Version control	Git/GitHub

These are more valuable than simply having a large number of pages.

A booking platform must correctly handle the business rules behind its interface.

For example, displaying 10 available tickets is easy. Ensuring that 10 tickets cannot accidentally become 15 bookings under concurrent traffic is a real engineering challenge.

That is one of the main technical problems we designed OnShow to address.

17. Our overall development philosophy
The decisions throughout this project follow five principles:
1. Keep it simple initially: Avoid unnecessary microservices and infrastructure.
2. Build correctly: Follow TDD and validate important business rules.
3. Protect data: Use transactions, constraints, and ownership checks.
4. Design for maintainability: Separate responsibilities and use reusable components.
5. Prepare for growth: Keep interfaces and architecture flexible enough to evolve.
We do not want to build an unnecessarily complicated application just to make it appear enterprise-level.

We want a working application with a strong engineering foundation.
18. Final conclusion
OnShow started as an event ticket booking assessment project. During our discussions, we moved beyond the initial feature list and considered the product from multiple perspectives:
- What should the product accomplish?
- Who will use it?
- What pages should exist?
- How should event hosting work?
- Which technologies make sense?
- Why should we choose a modular monolith?
- How can we prevent overbooking?
- How do we protect user data?
- How should we test the application?
- What happens when traffic increases?
- How can we evolve the system without rewriting everything?
The final direction is a React-based event discovery and booking experience, supported by a FastAPI modular monolith and PostgreSQL database.

Our immediate objective is to complete the essential customer, host, and administrator workflows with reliable backend logic, meaningful tests, and clean code.

Our long-term objective is to evolve OnShow into a dependable event platform that can support more users, event hosts, payment functionality, digital tickets, and eventually mobile applications.

OnShow is not just about booking an event. It is about making event discovery, hosting, and participation easier through reliable software.