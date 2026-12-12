"use strict";

(async function showTeamsInviteLocalTime() {
  if (document.getElementById("teams-invite-local-time")) {
    return;
  }

  const details = await messenger.runtime.sendMessage({
    command: "teamsInviteLocalTime"
  });

  if (!details || details.error || !details.start) {
    return;
  }

  const banner = document.createElement("section");
  banner.id = "teams-invite-local-time";
  banner.setAttribute("role", "note");

  const heading = document.createElement("div");
  heading.className = "teams-time-heading";
  heading.textContent = "Microsoft Teams meeting — your local time";

  const time = document.createElement("div");
  time.className = "teams-time-value";
  time.textContent = details.range;

  const zone = document.createElement("div");
  zone.className = "teams-time-zone";
  zone.textContent = details.zoneLabel;

  banner.append(heading, time, zone);

  const people = [];
  if (details.organizer?.name || details.organizer?.email) {
    const organizer = document.createElement("div");
    organizer.className = "teams-person";
    const label = document.createElement("span");
    label.className = "teams-person-label";
    label.textContent = "Organizer: ";
    organizer.append(label, personText(details.organizer));
    people.push(organizer);
  }

  if (details.attendees?.length) {
    const attendeeBlock = document.createElement("div");
    attendeeBlock.className = "teams-attendees";
    const label = document.createElement("div");
    label.className = "teams-person-label";
    label.textContent = "Invited:";
    const list = document.createElement("ul");
    for (const attendee of details.attendees) {
      const item = document.createElement("li");
      item.textContent = personText(attendee);
      list.append(item);
    }
    attendeeBlock.append(label, list);
    people.push(attendeeBlock);
  }

  if (people.length) {
    const peopleBlock = document.createElement("div");
    peopleBlock.className = "teams-people";
    peopleBlock.append(...people);
    banner.append(peopleBlock);
  }

  document.body.prepend(banner);

  function personText(person) {
    const identity = person.name && person.email
      ? `${person.name} <${person.email}>`
      : person.name || person.email || "Unknown attendee";
    const statuses = {
      ACCEPTED: "Accepted",
      DECLINED: "Declined",
      DELEGATED: "Delegated",
      "NEEDS-ACTION": "No response",
      TENTATIVE: "Tentative"
    };
    return person.status && statuses[person.status]
      ? `${identity} — ${statuses[person.status]}`
      : identity;
  }
})();
