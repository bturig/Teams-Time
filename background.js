/* global TeamsInviteCalendar */

"use strict";

async function calendarTextForMessage(messageId) {
  if (messenger.messages.listInlineTextParts) {
    const parts = await messenger.messages.listInlineTextParts(messageId);
    const calendarPart = parts.find((part) =>
      String(part.contentType || "").toLowerCase().startsWith("text/calendar")
    );
    if (calendarPart?.content) {
      return calendarPart.content;
    }
  }

  const attachments = await messenger.messages.listAttachments(messageId);
  const calendarAttachment = attachments.find((attachment) => {
    const contentType = String(attachment.contentType || "").toLowerCase();
    const name = String(attachment.name || "").toLowerCase();
    return contentType.startsWith("text/calendar") || name.endsWith(".ics");
  });

  if (!calendarAttachment) {
    return null;
  }

  const file = await messenger.messages.getAttachmentFile(
    messageId,
    calendarAttachment.partName
  );
  return file.text();
}

async function meetingDetailsForTab(tabId) {
  const displayed = await messenger.messageDisplay.getDisplayedMessages(tabId);
  const messages = displayed?.messages || displayed || [];
  if (messages.length !== 1) {
    return null;
  }

  const header = messages[0];
  const calendarText = await calendarTextForMessage(header.id);
  if (!calendarText) {
    return null;
  }

  const event = TeamsInviteCalendar.parseEvent(calendarText);
  if (!event || !TeamsInviteCalendar.looksLikeTeamsInvite(event, calendarText)) {
    return null;
  }

  return {
    ...TeamsInviteCalendar.formatEvent(event),
    subject: header.subject || event.summary || "Microsoft Teams meeting",
    organizer: event.organizer,
    attendees: event.attendees
  };
}

messenger.runtime.onMessage.addListener((message, sender) => {
  if (message?.command !== "teamsInviteLocalTime" || !sender.tab?.id) {
    return false;
  }

  return meetingDetailsForTab(sender.tab.id).catch((error) => ({
    error: error instanceof Error ? error.message : String(error)
  }));
});

messenger.messageDisplayScripts.register({
  js: [{ file: "message-display.js" }],
  css: [{ file: "message-display.css" }]
});
