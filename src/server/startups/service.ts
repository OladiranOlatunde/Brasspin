import { startupSlugBase, type PutStartupInput } from "@/server/domain/startup-input";
import { can } from "@/server/policy/can";
import { UniqueViolation } from "@/server/offers/repository";
import type { ServiceResult } from "@/server/offers/service";
import type { StartupChanges, StartupRepository, StartupRow } from "@/server/startups/repository";

export type StartupServiceDeps = {
  repo: StartupRepository;
  now: () => Date;
  newId: () => string;
  randomSuffix: () => string;
};

export type StartupView = {
  id: string;
  slug: string;
  name: string;
  website_url: string;
  pitch: string | null;
  country: string | null;
  founding_partner_number: number | null;
};

export type PutStartupResult = { startup: StartupView; created: boolean };

const SLUG_ATTEMPTS = 5;

const ok = <T>(value: T): ServiceResult<T> => ({ ok: true, value });

export function toStartupView(row: StartupRow): StartupView {
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    website_url: row.websiteUrl,
    pitch: row.pitch,
    country: row.country,
    founding_partner_number: row.foundingPartnerNumber,
  };
}

const changesFrom = (input: PutStartupInput): StartupChanges => ({
  name: input.name,
  websiteUrl: input.website_url,
  pitch: input.pitch,
  country: input.country,
});

const snapshot = (value: StartupChanges) => ({
  name: value.name,
  website_url: value.websiteUrl,
  pitch: value.pitch,
  country: value.country,
});

export function createStartupService(deps: StartupServiceDeps) {
  const { repo } = deps;

  async function updateExisting(
    userId: string,
    existing: StartupRow,
    changes: StartupChanges,
    requestId: string,
  ): Promise<ServiceResult<PutStartupResult>> {
    const before: StartupChanges = {
      name: existing.name,
      websiteUrl: existing.websiteUrl,
      pitch: existing.pitch,
      country: existing.country,
    };
    const unchanged =
      before.name === changes.name &&
      before.websiteUrl === changes.websiteUrl &&
      before.pitch === changes.pitch &&
      before.country === changes.country;
    // PUT is idempotent: sending the same profile again writes nothing, not even an audit row.
    if (unchanged) return ok({ startup: toStartupView(existing), created: false });

    const updated = await repo.updateStartup(userId, changes, {
      actorUserId: userId,
      action: "startup.update",
      entityType: "startup",
      entityId: existing.id,
      before: snapshot(before),
      after: snapshot(changes),
      requestId,
    });
    if (!updated) {
      return { ok: false, code: "internal_error", message: "The startup profile could not be saved. Try again." };
    }
    return ok({ startup: toStartupView(updated), created: false });
  }

  async function putStartup(
    userId: string,
    input: PutStartupInput,
    requestId: string,
  ): Promise<ServiceResult<PutStartupResult>> {
    if (!can({ id: userId }, "startup:write")) {
      return { ok: false, code: "forbidden", message: "You cannot edit this startup." };
    }
    const changes = changesFrom(input);

    const existing = await repo.findStartupByOwner(userId);
    if (existing) return updateExisting(userId, existing, changes, requestId);

    const base = startupSlugBase(input.name);
    const createdAt = deps.now();
    const id = deps.newId();

    for (let attempt = 0; attempt < SLUG_ATTEMPTS; attempt += 1) {
      // The plain name makes the nicest address, so it is tried first; a suffix only on a clash.
      const slug = attempt === 0 ? base : `${base}-${deps.randomSuffix()}`;
      try {
        const row = await repo.insertStartup(
          {
            id,
            ownerUserId: userId,
            slug,
            name: changes.name,
            websiteUrl: changes.websiteUrl,
            pitch: changes.pitch,
            country: changes.country,
            createdAt,
          },
          {
            actorUserId: userId,
            action: "startup.create",
            entityType: "startup",
            entityId: id,
            before: null,
            after: { ...snapshot(changes), slug },
            requestId,
          },
        );
        return ok({ startup: toStartupView(row), created: true });
      } catch (error) {
        if (!(error instanceof UniqueViolation)) throw error;
        if (error.constraint.includes("one_per_owner")) {
          // A parallel request created this owner's startup first. Treat ours as an update.
          const raced = await repo.findStartupByOwner(userId);
          if (raced) return updateExisting(userId, raced, changes, requestId);
        }
        if (error.constraint.includes("slug")) continue;
        throw error;
      }
    }
    return { ok: false, code: "internal_error", message: "Could not create a unique link for this startup. Try again." };
  }

  return { putStartup };
}

export type StartupService = ReturnType<typeof createStartupService>;
