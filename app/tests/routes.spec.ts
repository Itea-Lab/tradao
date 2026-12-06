import { describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-svelte";
import { page } from "vitest/browser";
import { createClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";

import HomePage from "../src/routes/+page.svelte";
import ErrorPage from "../src/routes/+error.svelte";
import LoginPage from "../src/routes/login/+page.svelte";
import AboutPage from "../src/routes/about/+page.svelte";
import CalendarPage from "../src/routes/calendar/+page.svelte";
import OrganisersPage from "../src/routes/organisers/+page.svelte";
import OrganiserEventsPage from "../src/routes/organisers/events/+page.svelte";
import OrganiserTicketsPage from "../src/routes/organisers/tickets/+page.svelte";
import OrganiserCheckInPage from "../src/routes/organisers/check-in/+page.svelte";
import { load as loadOrganisersLayout } from "../src/routes/organisers/+layout.server";

const routeMocks = vi.hoisted(() => ({
	getProfile: vi.fn().mockResolvedValue(null),
	getEvents: vi.fn().mockResolvedValue([]),
	getTicketsWithDetails: vi.fn().mockResolvedValue([]),
}));

vi.mock("#lib/remotes/auth.remote.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("#lib/remotes/auth.remote.js")>()),
	getProfile: routeMocks.getProfile,
}));

vi.mock("#lib/remotes/events.remote.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("#lib/remotes/events.remote.js")>()),
	getEvents: routeMocks.getEvents,
}));

vi.mock("#lib/remotes/tickets.remote.js", async (importOriginal) => ({
	...(await importOriginal<typeof import("#lib/remotes/tickets.remote.js")>()),
	getTicketsWithDetails: routeMocks.getTicketsWithDetails,
}));

const organiserPaths = [
	"/organisers",
	"/organisers/events",
	"/organisers/tickets?eventID=event-1",
	"/organisers/check-in",
];

const authenticatedUser = {
	id: "organiser-1",
	app_metadata: { provider: "email", providers: ["email"] },
	user_metadata: { display_name: "Test Organiser" },
	aud: "authenticated",
	created_at: "2026-01-01T00:00:00.000Z",
	email: "organiser@example.com",
} satisfies User;

function createLayoutEvent(path: string, user: User | null, authError: Error | null) {
	const supabase = {
		auth: {
			getUser: vi.fn().mockResolvedValue({ data: { user }, error: authError }),
		},
	};

	return {
		locals: { supabase },
		url: new URL(path, "http://localhost"),
	} as unknown as Parameters<typeof loadOrganisersLayout>[0];
}

describe("Home page (/)", () => {
	it("should render the home page component", async () => {
		const { container } = await render(HomePage);

		await expect.element(container).toBeInTheDocument();
	});
});

describe("Login page (/login)", () => {
	it("should render the login page component", async () => {
		const { container } = await render(LoginPage);

		await expect.element(container).toBeInTheDocument();
	});
});

describe("About page (/about)", () => {
	it("should render the about page component", async () => {
		const { container } = await render(AboutPage);

		await expect.element(container).toBeInTheDocument();
	});
});

describe("Calendar page (/calendar)", () => {
	it("should render the calendar page component", async () => {
		const { container } = await render(CalendarPage);

		await expect.element(container).toBeInTheDocument();
	});
});

describe("Organiser routes", () => {
	it.each(organiserPaths)(
		"redirects unauthenticated users from %s to login",
		async (path) => {
			const authError = new Error("Auth session missing");
			authError.name = "AuthSessionMissingError";

			await expect(
				loadOrganisersLayout(createLayoutEvent(path, null, authError)),
			).rejects.toMatchObject({
				status: 303,
				location: `/login?redirectTo=${encodeURIComponent(path)}`,
			});
		},
	);

	it.each(organiserPaths)("allows authenticated users through to %s", async (path) => {
		await expect(
			loadOrganisersLayout(createLayoutEvent(path, authenticatedUser, null)),
		).resolves.toEqual({ user: authenticatedUser });
	});
});

describe("Organiser pages", () => {
	it("should render the organiser home page", async () => {
		await render(OrganisersPage, {
			props: {
				data: {
					user: authenticatedUser,
					claims: undefined,
					supabase: createClient("http://localhost", "test-key"),
				},
			},
		});

		await expect.element(page.getByText("Manage Events")).toBeInTheDocument();
	});

	it("should render the organiser events page", async () => {
		await render(OrganiserEventsPage);

		await expect
			.element(page.getByRole("heading", { name: "Manage Events" }))
			.toBeInTheDocument();
	});

	it("should render the organiser tickets page", async () => {
		await render(OrganiserTicketsPage);

		await expect
			.element(page.getByText("Manage Your Event Tickets"))
			.toBeInTheDocument();
	});

	it("should render the organiser check-in page", async () => {
		await render(OrganiserCheckInPage);

		await expect
			.element(page.getByText("Validate your participants' ticket"))
			.toBeInTheDocument();
	});
});

describe("Error page (/+error.svelte)", () => {
	it("should render the error page component", async () => {
		render(ErrorPage);

		const errorIcon = page.getByTestId("error-icon");
		const errorStatus = page.getByTestId("error-status");
		const errorMessage = page.getByTestId("error-message");

		await expect.element(errorIcon).toBeInTheDocument();
		await expect.element(errorStatus).toBeInTheDocument();
		await expect.element(errorMessage).toBeInTheDocument();
	});
});
