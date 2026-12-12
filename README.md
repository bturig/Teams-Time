# Teams-Time

Developed by **myBigDogSoftware**.

A small Thunderbird add-on that reads the calendar (`text/calendar` or `.ics`)
part of a Microsoft Teams invitation and adds a clearly labelled local-time banner
above the email. The banner also lists the organizer and invited attendees, including
their response status when supplied by the invitation. The original message is never
changed.

## Download

### [Download Teams-Time.xpi](https://github.com/bturig/Teams-Time/releases/latest/download/Teams-Time.xpi)

After downloading, follow the installation steps below. The download and all processing
remain local to your computer.

## Screenshot

![Teams-Time displaying a sanitized Microsoft Teams invitation](assets/teams-time-sanitized-screenshot-v2.png)

## Why this is safer than rewriting the invitation

Teams and Outlook invitation HTML varies between versions and organizations. The
embedded iCalendar event is the authoritative meeting data, so the add-on reads
`DTSTART` and `DTEND` from that data and formats those instants using Thunderbird's
system time zone. It supports UTC, IANA time-zone identifiers, and the common
Windows time-zone identifiers emitted by Outlook.

## Install

1. Download `Teams-Time.xpi` using the link above, or build it from source (see below).
2. In Thunderbird, open **Add-ons and Themes**.
3. Choose the gear menu, then **Install Add-on From File…**.
4. Select the XPI and approve its read-message permission.

The banner appears only for messages whose calendar data contains a Microsoft Teams
link or label. Existing messages may need to be reopened after installation.

## Compatibility

- Requires Thunderbird 128.0 or newer.
- Tested successfully with Thunderbird 153.9.0 on Windows.

## Build

From PowerShell in this directory:

```powershell
Compress-Archive -Path manifest.json,background.js,message-display.js,message-display.css,lib -DestinationPath Teams-Time.zip -Force
Move-Item Teams-Time.zip Teams-Time.xpi -Force
```

Thunderbird add-ons are ZIP archives with an `.xpi` extension.

## Privacy

All parsing happens locally in Thunderbird. The add-on makes no network requests,
does not send mail, and does not alter stored messages or calendar events.

## License

Teams-Time is released under the MIT License. Copyright (c) 2026
myBigDogSoftware.
