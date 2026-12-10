import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import api, { isSessionExpired } from "../api/axios";
import { ToastProvider } from "../context/ToastContext";
import { RequireAuth, RequireRole } from "../components/RequireAuth";
import Goals from "./Goals";
import Investor from "./Investor";
import { profileChanges } from "./Startup";
import { getErrorMessage } from "../utils/errors";
import { safeUrl } from "../utils/format";

function mockGet(routes) {
  return vi.spyOn(api, "get").mockImplementation(async (url) => {
    if (!(url in routes)) throw new Error(`unexpected GET ${url}`);
    return { data: routes[url] };
  });
}

function mount(ui, path = "/") {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>
  );
}

const guarded = (
  <Routes>
    <Route path="/" element={<p>login page</p>} />
    <Route element={<RequireAuth />}>
      <Route element={<RequireRole role="founder" />}>
        <Route path="/dashboard" element={<p>founder page</p>} />
      </Route>
      <Route element={<RequireRole role="investor" />}>
        <Route path="/investor" element={<p>investor page</p>} />
      </Route>
    </Route>
  </Routes>
);

beforeEach(() => localStorage.setItem("token", "t"));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("route guards", () => {
  it("sends a visitor without a token to login", async () => {
    localStorage.clear();
    mount(guarded, "/dashboard");
    expect(await screen.findByText("login page")).toBeInTheDocument();
  });

  it("sends an investor away from founder pages", async () => {
    mockGet({ "/auth/me": { id: 2, role: "investor" } });
    mount(guarded, "/dashboard");
    expect(await screen.findByText("investor page")).toBeInTheDocument();
  });

  it("sends a founder away from investor pages", async () => {
    mockGet({ "/auth/me": { id: 1, role: "founder" } });
    mount(guarded, "/investor");
    expect(await screen.findByText("founder page")).toBeInTheDocument();
  });
});

describe("goal form", () => {
  it("creates a goal for the chosen startup", async () => {
    const get = mockGet({
      "/startup/get_startups": [{ id: 4, name: "Alpha" }, { id: 9, name: "Beta" }],
      "/goal/get_my_goals": []
    });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: {} });
    mount(<Goals />);

    fireEvent.change(await screen.findByLabelText("Title"), { target: { value: "Ship" } });
    fireEvent.change(screen.getByLabelText("Description"), { target: { value: "v1" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Goal" }));
    expect(await screen.findByText("Please select a startup before creating a goal.")).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Startup"), { target: { value: "9" } });
    fireEvent.click(screen.getByRole("button", { name: "Create Goal" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/goal/create", { title: "Ship", description: "v1", startup_id: 9 }));
    expect(get).toHaveBeenCalledWith("/startup/get_startups", { params: { limit: 100 } });
  });

  it("links to startup creation when there is none", async () => {
    mockGet({ "/startup/get_startups": [], "/goal/get_my_goals": [] });
    mount(<Goals />);
    expect(await screen.findByRole("link", { name: "Create a startup" })).toHaveAttribute("href", "/startup");
  });
});

describe("investor listings", () => {
  const page = {
    items: [{ id: 3, name: "Gamma", description: "", revenue: null, funding_sought: 5000, is_watchlisted: false }],
    total: 1, page: 1, limit: 12, total_pages: 1
  };

  it("shows real values and marks missing ones", async () => {
    mockGet({ "/investor/discover": page, "/investor/filters": { industries: ["Health"], stages: [] } });
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: {} });
    mount(<Investor />);

    expect(await screen.findByRole("heading", { name: "Gamma" })).toBeInTheDocument();
    expect(screen.getByText("Not provided")).toBeInTheDocument();
    expect(screen.getByText(`₹${(5000).toLocaleString()}`)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Save Gamma to watchlist" }));
    await waitFor(() => expect(post).toHaveBeenCalledWith("/investor/watchlist", { startup_id: 3 }));
    expect(await screen.findByText("Added to watchlist")).toBeInTheDocument();
  });

  it("shows an error with a retry when listings fail", async () => {
    vi.spyOn(api, "get").mockRejectedValue({ request: {} });
    mount(<Investor />);
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("helpers", () => {
  it("keeps a rejected login on the page", () => {
    expect(isSessionExpired({ response: { status: 401 }, config: { url: "/auth/login" } })).toBe(false);
    expect(isSessionExpired({ response: { status: 401 }, config: { url: "/goal/get_my_goals" } })).toBe(true);
  });

  it("reads FastAPI validation errors", () => {
    const err = { response: { status: 422, data: { detail: [{ loc: ["body", "title"], msg: "Field required" }] } } };
    expect(getErrorMessage(err)).toBe("title: Field required");
  });

  it("only allows http links", () => {
    expect(safeUrl("javascript:alert(1)")).toBeNull();
    expect(safeUrl("https://example.com")).toBe("https://example.com/");
  });

  it("sends only changed profile fields", () => {
    const startup = { name: "A", team_size: 2, website: null };
    expect(profileChanges(startup, { name: "A", team_size: "3" })).toEqual({ changes: { team_size: 3 } });
    expect(profileChanges(startup, { name: "A", team_size: 2, website: "javascript:1" }).error).toBeTruthy();
  });
});
