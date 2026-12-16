The web folder contains numerous example projects.
webcorn.gld is the entry point that sets up webrunners, which setup individual twigs derived from the website.twg of the project.


Flags cheat sheet:

For running webcorn (./acorn)
    --project=[file path] : sets the project path everything will be looked for in
    --unitcode=[file path] : sets what webrunner to use (by default it's webrunner.gld)
    --twigcode=[file path] : sets what project is being launched (by deafult it's test.twg)
    --port=[number] : sets the port (by default its 8080)
    --script : a script to append to all twigcodes
    --units : how many units to startup, this is needed for Webcorn
    --init : restart in an init.gld that has this
    --verbosity=[0-3] : prints to terminal each request and startup with varying information
    --help=

Example normal run:

./acorn [flags] < [source]
like:
./acorn --project=web/testing/ --units=4 < web/webcorn.gld
Or for help queries:
./acorn --help < help.gld
./acorn --help=Ptr < help.gld
./acorn --topic=locking < help.gld


Useful:

DEBUG_ROOT_X_[VERBOSE or BRIEF] can be inserted into a program to give a nodenet dump of its scope.
DEBUG_NODE_X(expr) is a more targeted version.
dump_subunit([sub],[true/false, true to clear false to append]) and check printout.txt

Ternery expressions need to be wrapped in parens (x?y:x).
Nonexistent methods will add a field, obj.prop creates.
Use uscw to log every execution and urcw to stop it if you are getting a silent crash.
.put does not replace, use [] = for that, things suppourt multiple entries with the same key.
All things start locked on consturction, .clear_all_locks will clear them all when preparing memory for concurrent access. you can see this pattern in init.gld scripts.
Strings are multiline by default and preserve their newlines.
There's all the standard C style bitwise operators, be careful with decimal literals and |, since they parse as Ptrs without a space.

