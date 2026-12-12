"use strict";

const TeamsInviteCalendar = (() => {
  const WINDOWS_TO_IANA = {
    "Dateline Standard Time": "Etc/GMT+12",
    "UTC-11": "Etc/GMT+11",
    "Aleutian Standard Time": "America/Adak",
    "Hawaiian Standard Time": "Pacific/Honolulu",
    "Alaskan Standard Time": "America/Anchorage",
    "Pacific Standard Time": "America/Los_Angeles",
    "Mountain Standard Time": "America/Denver",
    "US Mountain Standard Time": "America/Phoenix",
    "Central Standard Time": "America/Chicago",
    "Eastern Standard Time": "America/New_York",
    "US Eastern Standard Time": "America/Indianapolis",
    "Atlantic Standard Time": "America/Halifax",
    "Newfoundland Standard Time": "America/St_Johns",
    "SA Eastern Standard Time": "America/Cayenne",
    "Argentina Standard Time": "America/Buenos_Aires",
    "Greenwich Standard Time": "Atlantic/Reykjavik",
    "GMT Standard Time": "Europe/London",
    "W. Europe Standard Time": "Europe/Berlin",
    "Central Europe Standard Time": "Europe/Budapest",
    "Romance Standard Time": "Europe/Paris",
    "Central European Standard Time": "Europe/Warsaw",
    "South Africa Standard Time": "Africa/Johannesburg",
    "Egypt Standard Time": "Africa/Cairo",
    "Israel Standard Time": "Asia/Jerusalem",
    "Arab Standard Time": "Asia/Riyadh",
    "Arabian Standard Time": "Asia/Dubai",
    "India Standard Time": "Asia/Kolkata",
    "Bangladesh Standard Time": "Asia/Dhaka",
    "SE Asia Standard Time": "Asia/Bangkok",
    "Singapore Standard Time": "Asia/Singapore",
    "China Standard Time": "Asia/Shanghai",
    "Tokyo Standard Time": "Asia/Tokyo",
    "Korea Standard Time": "Asia/Seoul",
    "AUS Eastern Standard Time": "Australia/Sydney",
    "E. Australia Standard Time": "Australia/Brisbane",
    "Tasmania Standard Time": "Australia/Hobart",
    "New Zealand Standard Time": "Pacific/Auckland",
    UTC: "UTC"
  };

  function unfold(text) {
    return String(text).replace(/\r?\n[ \t]/g, "");
  }

  function unescapeText(value) {
    return value
      .replace(/\\n/gi, "\n")
      .replace(/\\,/g, ",")
      .replace(/\\;/g, ";")
      .replace(/\\\\/g, "\\");
  }

  function properties(lines, name) {
    const prefix = `${name.toUpperCase()}`;
    const matches = [];
    for (const line of lines) {
      const separator = line.indexOf(":");
      if (separator < 0) continue;
      const left = line.slice(0, separator);
      if (left.split(";", 1)[0].toUpperCase() !== prefix) continue;

      const params = {};
      for (const item of left.split(";").slice(1)) {
        const equals = item.indexOf("=");
        if (equals > 0) {
          params[item.slice(0, equals).toUpperCase()] = item
            .slice(equals + 1)
            .replace(/^"|"$/g, "");
        }
      }
      matches.push({ value: line.slice(separator + 1), params });
    }
    return matches;
  }

  function property(lines, name) {
    return properties(lines, name)[0] || null;
  }

  function unescapeParameter(value) {
    return unescapeText(String(value || ""))
      .replace(/\^n/gi, "\n")
      .replace(/\^'/g, '"')
      .replace(/\^\^/g, "^");
  }

  function parsePerson(item) {
    if (!item) return null;
    const rawAddress = unescapeText(item.value.trim()).replace(/^mailto:/i, "");
    let email = rawAddress;
    try {
      email = decodeURIComponent(rawAddress);
    } catch (_error) {
      // Keep the original address if it is not percent-encoded correctly.
    }

    const name = unescapeParameter(item.params.CN).trim();
    return {
      name,
      email,
      role: String(item.params.ROLE || "").toUpperCase(),
      status: String(item.params.PARTSTAT || "").toUpperCase()
    };
  }

  function wallParts(value) {
    const match = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?)?$/.exec(value);
    if (!match) return null;
    return {
      year: Number(match[1]),
      month: Number(match[2]),
      day: Number(match[3]),
      hour: Number(match[4] || 0),
      minute: Number(match[5] || 0),
      second: Number(match[6] || 0)
    };
  }

  function partsInZone(date, timeZone) {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23"
    });
    return Object.fromEntries(
      formatter
        .formatToParts(date)
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, Number(part.value)])
    );
  }

  function wallTimeToDate(parts, timeZone) {
    const wanted = Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
    let candidate = wanted;

    for (let index = 0; index < 4; index += 1) {
      const shown = partsInZone(new Date(candidate), timeZone);
      const shownAsUtc = Date.UTC(
        shown.year,
        shown.month - 1,
        shown.day,
        shown.hour,
        shown.minute,
        shown.second
      );
      const correction = wanted - shownAsUtc;
      candidate += correction;
      if (correction === 0) break;
    }
    return new Date(candidate);
  }

  function parseDate(propertyValue) {
    if (!propertyValue) return null;
    const raw = propertyValue.value.trim();
    const isUtc = raw.endsWith("Z");
    const parts = wallParts(isUtc ? raw.slice(0, -1) : raw);
    if (!parts) return null;

    if (isUtc) {
      return new Date(
        Date.UTC(
          parts.year,
          parts.month - 1,
          parts.day,
          parts.hour,
          parts.minute,
          parts.second
        )
      );
    }

    const sourceTzid = propertyValue.params.TZID || null;
    const timeZone = WINDOWS_TO_IANA[sourceTzid] || sourceTzid;
    if (timeZone) {
      try {
        return wallTimeToDate(parts, timeZone);
      } catch (_error) {
        // Unknown TZID: fall through to the local zone instead of hiding the invite.
      }
    }

    return new Date(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    );
  }

  function parseEvent(icsText) {
    const text = unfold(icsText);
    const match = /BEGIN:VEVENT\r?\n([\s\S]*?)\r?\nEND:VEVENT/i.exec(text);
    if (!match) return null;
    const lines = match[1].split(/\r?\n/);
    const start = parseDate(property(lines, "DTSTART"));
    const end = parseDate(property(lines, "DTEND"));
    if (!start || Number.isNaN(start.getTime())) return null;

    const summary = property(lines, "SUMMARY");
    const location = property(lines, "LOCATION");
    const description = property(lines, "DESCRIPTION");
    const organizer = parsePerson(property(lines, "ORGANIZER"));
    const attendees = properties(lines, "ATTENDEE")
      .map(parsePerson)
      .filter(Boolean);
    return {
      start,
      end: end && !Number.isNaN(end.getTime()) ? end : null,
      summary: summary ? unescapeText(summary.value) : "",
      location: location ? unescapeText(location.value) : "",
      description: description ? unescapeText(description.value) : "",
      organizer,
      attendees
    };
  }

  function looksLikeTeamsInvite(event, icsText) {
    const haystack = [
      event.location,
      event.description,
      event.summary,
      icsText
    ].join("\n");
    return /Microsoft Teams|teams\.microsoft\.com|teams\.live\.com/i.test(haystack);
  }

  function formatEvent(event) {
    const dateFormatter = new Intl.DateTimeFormat(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric"
    });
    const timeFormatter = new Intl.DateTimeFormat(undefined, {
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short"
    });
    const zoneFormatter = new Intl.DateTimeFormat(undefined, {
      timeZoneName: "long"
    });
    const zoneLabel = zoneFormatter
      .formatToParts(event.start)
      .find((part) => part.type === "timeZoneName")?.value || "Local time";

    let range = `${dateFormatter.format(event.start)}, ${timeFormatter.format(event.start)}`;
    if (event.end) {
      const sameDay =
        event.start.getFullYear() === event.end.getFullYear() &&
        event.start.getMonth() === event.end.getMonth() &&
        event.start.getDate() === event.end.getDate();
      range = sameDay
        ? `${dateFormatter.format(event.start)}, ${timeFormatter.format(event.start)}–${timeFormatter.format(event.end)}`
        : `${dateFormatter.format(event.start)}, ${timeFormatter.format(event.start)} – ${dateFormatter.format(event.end)}, ${timeFormatter.format(event.end)}`;
    }

    return {
      start: event.start.toISOString(),
      end: event.end?.toISOString() || null,
      range,
      zoneLabel
    };
  }

  return { formatEvent, looksLikeTeamsInvite, parseEvent };
})();

if (typeof module !== "undefined") {
  module.exports = TeamsInviteCalendar;
}
