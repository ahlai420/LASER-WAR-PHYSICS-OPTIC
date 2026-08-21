SWAPPING THE ARTWORK
====================

Three pictures are used, one per panel. To change any of them, replace the
file and KEEP THE SAME FILE NAME. Nothing in the code needs editing.

  story-background.jpg   shown behind the Story Background panel
  how-to-play.jpg        shown behind the How to Play panel
  optics-theory.jpg      shown behind the Optics Theory panel

After replacing a file, refresh the browser with Ctrl+Shift+R. Browsers cache
images hard, so an ordinary refresh will often still show the old picture.

Notes
-----
Shape: wide, roughly 16:9. The panel crops to about 400x218, centred, so keep
anything important away from the edges.

Size: resize to about 1920 pixels wide and save as JPEG before dropping it in.
The originals for these were around 8 MB each, which made the game slow to
load; at 1920 wide they are under 320 KB with no visible loss.

Format: .jpg is expected. To use a .png instead, change the file name in
components/Briefing.tsx to match.

A dark gradient is drawn over the lower part of each picture so the engraved
text stays readable, so pictures that are bright at the bottom still work.
