const assert = require("node:assert/strict");
const test = require("node:test");

const calendar = require("../lib/calendar.js");

test("parses UTC Teams event", () => {
  const event = calendar.parseEvent([
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART:20261212T180000Z",
    "DTEND:20261212T190000Z",
    "SUMMARY:Planning",
    "LOCATION:Microsoft Teams Meeting",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n"));

  assert.equal(event.start.toISOString(), "2026-12-12T18:00:00.000Z");
  assert.equal(event.end.toISOString(), "2026-12-12T19:00:00.000Z");
});

test("converts Outlook Windows time zone with daylight saving", () => {
  const event = calendar.parseEvent([
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART;TZID=Eastern Standard Time:20260715T090000",
    "DTEND;TZID=Eastern Standard Time:20260715T100000",
    "DESCRIPTION:Join https://teams.microsoft.com/l/meetup-join/example",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n"));

  assert.equal(event.start.toISOString(), "2026-07-15T13:00:00.000Z");
  assert.equal(event.end.toISOString(), "2026-07-15T14:00:00.000Z");
  assert.equal(calendar.looksLikeTeamsInvite(event, ""), true);
});

test("unfolds folded iCalendar lines", () => {
  const event = calendar.parseEvent([
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART:20261212T180000Z",
    "DESCRIPTION:Join https://teams.micro",
    " soft.com/l/meetup-join/example",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n"));

  assert.match(event.description, /teams\.microsoft\.com/);
});

test("parses organizer and all invited attendees", () => {
  const event = calendar.parseEvent([
    "BEGIN:VCALENDAR",
    "BEGIN:VEVENT",
    "DTSTART:20261212T180000Z",
    "ORGANIZER;CN=Alex Organizer:mailto:alex@example.com",
    "ATTENDEE;CN=Bryon Smith;ROLE=REQ-PARTICIPANT;PARTSTAT=ACCEPTED:mailto:bryon@example.com",
    "ATTENDEE;CN=Taylor Jones;ROLE=OPT-PARTICIPANT;PARTSTAT=NEEDS-ACTION:mailto:taylor@example.com",
    "LOCATION:Microsoft Teams Meeting",
    "END:VEVENT",
    "END:VCALENDAR"
  ].join("\r\n"));

  assert.deepEqual(event.organizer, {
    name: "Alex Organizer",
    email: "alex@example.com",
    role: "",
    status: ""
  });
  assert.deepEqual(event.attendees, [
    {
      name: "Bryon Smith",
      email: "bryon@example.com",
      role: "REQ-PARTICIPANT",
      status: "ACCEPTED"
    },
    {
      name: "Taylor Jones",
      email: "taylor@example.com",
      role: "OPT-PARTICIPANT",
      status: "NEEDS-ACTION"
    }
  ]);
});
