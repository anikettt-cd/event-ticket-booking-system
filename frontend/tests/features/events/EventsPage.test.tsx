import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import EventsPage from "../../../src/features/events/pages/EventsPage";
import {
  listEvents,
  searchEvents,
  type TicketEvent,
} from "../../../src/lib/api";

const logout = vi.fn();

vi.mock("../../../src/features/auth/context/AuthContext", () => ({
  useAuth: () => ({ logout }),
}));

vi.mock("../../../src/lib/api", () => ({
  listEvents: vi.fn(),
  searchEvents: vi.fn(),
}));

function buildEvent(overrides: Partial<TicketEvent> = {}): TicketEvent {
  return {
    id: "1",
    event_code: "ROCK-1",
    name: "Rock Night",
    venue: "City Arena",
    category: "concert",
    starts_at: "2099-01-01T18:00:00Z",
    ticket_price: "499.00",
    capacity: 100,
    available_seats: 40,
    ...overrides,
  };
}

function renderPage() {
  render(
    <MemoryRouter>
      <EventsPage />
    </MemoryRouter>,
  );
}

async function findCard(name: string) {
  const articles = await screen.findAllByRole("article");
  const article = articles.find((item) =>
    within(item).queryByRole("heading", { name }),
  );

  if (!article) {
    throw new Error(`Event card not found: ${name}`);
  }

  return within(article);
}

async function openSearch(user: ReturnType<typeof userEvent.setup>) {
  const searchButton = screen.getByRole("button", {
    name: /Search events, concerts, sports and activities/i,
  });

  await user.click(searchButton);
}

describe("EventsPage", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    localStorage.clear();
  });

  it("shows each upcoming event with its details", async () => {
    vi.mocked(listEvents).mockResolvedValue([buildEvent()]);
    renderPage();

    const card = await findCard("Rock Night");

    expect(card.getByText("City Arena")).toBeInTheDocument();
    expect(card.getByText("₹499.00")).toBeInTheDocument();
    expect(card.getByText("40 seats left")).toBeInTheDocument();
    expect(card.getByRole("button", { name: "Book" })).toBeEnabled();
  });

  it("disables booking when an event is sold out", async () => {
    vi.mocked(listEvents).mockResolvedValue([
      buildEvent({ available_seats: 0 }),
    ]);
    renderPage();

    const card = await findCard("Rock Night");

    expect(card.getByRole("button", { name: "Sold out" })).toBeDisabled();
  });

  it("disables booking when an event has started", async () => {
    vi.mocked(listEvents).mockResolvedValue([
      buildEvent({ starts_at: "2000-01-01T18:00:00Z" }),
    ]);
    renderPage();

    const card = await findCard("Rock Night");

    expect(card.getByRole("button", { name: "Started" })).toBeDisabled();
  });

  it("explains when there are no upcoming events", async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    renderPage();

    expect(
      await screen.findByText("No upcoming events yet."),
    ).toBeInTheDocument();
  });

  it("shows the API error when events cannot load", async () => {
    vi.mocked(listEvents).mockRejectedValue(new Error("Server unavailable"));
    renderPage();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Server unavailable",
    );
  });

  it("logs the user out", async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    renderPage();

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Log out" }));

    expect(logout).toHaveBeenCalled();
  });

  it("searches with every filter the user fills in", async () => {
    vi.mocked(listEvents).mockResolvedValue([
      buildEvent(),
      buildEvent({
        id: "2",
        name: "Tech Summit",
        venue: "Convention Centre",
        category: "conference",
        ticket_price: "1500.00",
      }),
    ]);
    vi.mocked(searchEvents).mockResolvedValue([buildEvent()]);

    const user = userEvent.setup();
    renderPage();

    await openSearch(user);

    await user.type(
      screen.getByRole("searchbox", { name: "Search events" }),
      "rock",
    );
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole('button', { name: 'Concerts' }));
    await user.selectOptions(screen.getByLabelText("Price range"), "0-500");
    await user.selectOptions(screen.getByLabelText("Location"), "City Arena");
    await user.type(screen.getByLabelText("From date"), "2099-01-01");
    await user.type(screen.getByLabelText("To date"), "2099-01-31");

    await user.click(
      screen.getByRole("button", {
        name: "Search events",
        exact: true,
      }),
    );

    expect(searchEvents).toHaveBeenLastCalledWith({
      name: "rock",
      category: "concert",
      venue: "City Arena",
      min_price: "0",
      max_price: "500",
      start_after: new Date("2099-01-01T00:00:00").toISOString(),
      start_before: new Date("2099-01-31T23:59:59").toISOString(),
    });

    expect(await findCard("Rock Night")).toBeDefined();
  });

  it("explains when nothing matches the search", async () => {
   vi.mocked(listEvents).mockResolvedValue([buildEvent()])
vi.mocked(searchEvents)
  .mockResolvedValueOnce([])
  .mockResolvedValue([buildEvent()])

    const user = userEvent.setup();
    renderPage();

    await openSearch(user);

    await user.type(
      screen.getByRole("searchbox", { name: "Search events" }),
      "jazz",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Search events",
        exact: true,
      }),
    );

    expect(
      await screen.findByText("No events match your search."),
    ).toBeInTheDocument();
  });

  it("shows all events again after clearing the filters", async () => {
    vi.mocked(listEvents).mockResolvedValue([buildEvent()]);
    vi.mocked(searchEvents)
  .mockResolvedValueOnce([])
  .mockResolvedValue([buildEvent()]);

    const user = userEvent.setup();
    renderPage();

    await openSearch(user);

    await user.type(
      screen.getByRole("searchbox", { name: "Search events" }),
      "jazz",
    );

    await user.click(
      screen.getByRole("button", {
        name: "Search events",
        exact: true,
      }),
    );

    await screen.findByText("No events match your search.");

    await user.click(screen.getByRole("button", { name: "jazz" }));
    await user.click(screen.getByRole("button", { name: "Clear all" }));

    await user.click(
      screen.getByRole("button", {
        name: "Search events",
        exact: true,
      }),
    );

    expect(await findCard("Rock Night")).toBeDefined();
  });

  it("shows quick category filters for event discovery", async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    renderPage();

    expect(
      await screen.findByRole("button", { name: "All Events" }),
    ).toBeInTheDocument();

    expect(screen.getByRole("button", { name: "Concert" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Conference" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Sports" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Theatre" })).toBeInTheDocument();
  });

  it("filters events when a category is selected", async () => {
    vi.mocked(listEvents).mockResolvedValue([]);
    vi.mocked(searchEvents).mockResolvedValue([buildEvent()]);

    const user = userEvent.setup();
    renderPage();

    await user.click(await screen.findByRole("button", { name: "Concert" }));

    expect(searchEvents).toHaveBeenCalledWith({
      category: "concert",
    });

    expect(await findCard("Rock Night")).toBeDefined();
  });

  it("shows category, price range and location dropdowns", async () => {
    vi.mocked(listEvents).mockResolvedValue([
      buildEvent({ venue: "City Arena" }),
      buildEvent({
        id: "2",
        name: "Tech Summit",
        venue: "Convention Centre",
        category: "conference",
        ticket_price: "1500.00",
      }),
    ]);

    const user = userEvent.setup();
    renderPage();

    await openSearch(user);

    expect(screen.getByRole("button", { name: "Concert" })).toBeInTheDocument();
    expect(screen.getByLabelText("Price range")).toBeInTheDocument();
    expect(screen.getByLabelText("Location")).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "City Arena" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("option", { name: "Convention Centre" }),
    ).toBeInTheDocument();
  });
});
