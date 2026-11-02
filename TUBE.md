# Country Tube

Open it from the home screen (**Country Tube** button). It takes the whole screen.

- **Top left: Publish.** Choose **Video** or **Series**.
- **Top middle: search** (titles, descriptions, creator names, episode titles).
- **Top right: your account picture** -> your page: all your videos and series, change your
  profile picture and display name, sign out.

## Publishing
- **Video:** pick a video file (.mp4, .webm, .mov), title, description, Public/Private.
  Thumbnail: upload an image, or drag the slider to a moment in the video and press "Use this frame".
- **Series:** like a playlist, each video is an **episode** with its own title, description, video and
  thumbnail (image or moment in the video). Reorder with the arrows. The series itself has a title,
  description, Public/Private and a thumbnail (image upload only).
- **Edit any time** (Edit button on your page or on the watch page): change title, description,
  Public/Private, thumbnails, replace the video file, add/remove/reorder episodes, or delete.

## Watching
Anyone signed in can watch public videos/series, like (per video / per episode) and comment.
Comments can be deleted by their author or by the video's owner. Series play on to the next episode.
Private items are only visible to their owner.

## Where it is stored
In this app's own storage on this computer (IndexedDB database `cm_tube`), like animation saves.
So "people" means accounts on this computer for now. Sharing across computers needs the accounts server
extended to store videos (upload endpoints + file storage); the app side is ready to be pointed at it.
Not built yet: changing the sign-in @username (only the display name can be changed).

## Admins
Admin emails: `dominusmilner@gmail.com` (set in `adminEmails` in `app/index.html`, and `ADMIN_EMAILS` on the server).
An admin sees **Delete (admin)** on every other person's video/series (in browse, search, profiles and the watch page)
and can delete any comment. Deleting asks twice ("Really delete?"). Admins do not see other people's *private* videos.
- **Server mode:** the server decides who is admin. The admin must sign in with **Continue with Google** (Google verifies
  the email). Password sign-up with an admin email is refused, so nobody can sign up pretending to be you.
  Set `ADMIN_EMAILS=a@x.com,b@y.com` to add more.
- **This-computer mode:** create your account with that email on that computer. This is a convenience, not security:
  anyone using that computer can already open its storage.
