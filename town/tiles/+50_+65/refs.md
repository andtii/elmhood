# References

## Houses (`looks.ts`)

### Sources

- OpenStreetMap's footprints and Lantmäteriet's (Byggnad © Lantmäteriet, processed, CC BY 4.0), as generated in
  `tile.gen.json`. Neither gives a height here (`heightSource` default), nor a colour.
- Not yet looked at in Street View.

### Modelled

Every house in the tile has a line in `looks.ts`, all **guessed** for now: the colours and walls its id already gave
it, written down so that each line can be corrected from Street View. They draw the houses as before (checked
against `refineBuildings` and `houseLook`, line by line). No line sets a type: that would change a height the data
doesn't give. When a house has been seen, its line says `seen` or `far` and gets its type and walls; sheds and
garages seen get `plain`.
