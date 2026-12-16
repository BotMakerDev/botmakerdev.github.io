---
title: Migration rules
description: How a plugin removes or reshapes a public element over two releases, and how to write the @Migrate rule that carries bots across.
sidebar:
  order: 11
---

A bot calls your plugin's public API as ordinary Java. When you rename, reshape or remove a public method,
constructor, field or class, every bot that uses it stops compiling. A `@Migrate` rule says what the old element
becomes, and Studio rewrites each use in the bot when its author upgrades your plugin.

## Two releases

1. **Release N** keeps the old element, marked `@Deprecated(forRemoval = true)`. When the element's own body says what
   replaces it, that is all. Otherwise you add a `@Migrate` rule for it anywhere in your plugin, and your own build
   compiles the rule against the element that is still there.
2. **Release N+1** deletes the element, and its rule if it has one.

A plugin whose pom names `botmaker-plugin-parent` publishes a sources jar, and Studio reads your rules from it: the
annotation is kept only in sources. Studio reads the sources jar of the version the bot moves **from**, so an upgrade
from release N still finds the rule after N+1 dropped it. A bot that jumps from before N straight past it still
meets the rule: Studio walks every release in between whose sources jar holds a rule or an element marked for removal,
oldest first, and applies each one's rules in turn. A release Studio cannot download is skipped, and the author is told.

A rule the bot's author writes for the same element wins over yours. Two plugin rules for one element are both
refused.

## When the old element's body is the rule

A renamed method usually calls the new one. Studio reads that call and writes it in the bot, so you write no rule:

```java
@Deprecated(forRemoval = true)
public Scrolling holding(List<ImageTemplate> members) {
    return members(members);
}
```

A bot's `area.holding(pictures)` becomes `area.members(pictures)`. This works when:

- the body is one `return` or one statement; for a constructor, one `this(…)` call; for a constant, its value;
- everything it names is public and in a package a bot may use: nothing in an `internal` package, and nothing in the
  package of your plugin class unless the element is there too.

A whole type, an enum constant, a protected member, a generic class's constructor, an empty method a bot may
override, and a body that does more need a rule.
`botmaker plugin validate` lists each element whose body cannot serve, says why, and gives you the rule's signature
to fill in. A rule you write wins over the body.

## Writing a rule

A rule is a static method. **Its own signature names the old element**, so no member name is written as text. Its
body is what one use becomes, written against the API the bot moves to. Studio never runs it: at each use of the old
element, it substitutes the use's parts for the parameters.

```java
@Migrate(GameScreen.class)                                    // an instance method
static GameScreen marker(@Migrate.Self GameScreen self, ImageTemplate marker) {
    return self.markers(List.of(marker));
}

@Migrate(Run.class)                                           // a method gone, nothing in its place
static Run popups(@Migrate.Self Run self, Runnable popups) {
    return self;
}

@Migrate(ImageFinder.class)                                   // a static method, used as a statement
static void untilFind(ImageTemplate picture, Runnable step) {
    ImageFinder.repeatUntil(picture, step);
}

@Migrate(value = Rect.class, kind = Migrate.Kind.CONSTRUCTOR)
static Rect rect(int x, int y) {
    return new Rect(x, y, 0, 0);
}

@Migrate(value = State.class, kind = Migrate.Kind.FIELD)      // a constant
static State OFF() {
    return State.DISABLED;
}

@Migrate(name = "com.example.Area", kind = Migrate.Kind.TYPE) // a type that is gone
static Rect area(int x, int y, int width, int height) {
    return new Rect(x, y, width, height);
}
```

| `kind` | The old element is | The rule's |
|---|---|---|
| `METHOD` (the default) | a method of the owner | name is the old method's, and its parameter types pick the overload. A first parameter marked `@Migrate.Self` makes it an instance method. |
| `CONSTRUCTOR` | a constructor of the owner | parameter types pick the constructor. Its name is free. |
| `FIELD` | a field or constant of the owner | name is the old field's. It takes no parameter, or only its `@Migrate.Self` receiver for an instance field. |
| `TYPE` | the owner itself | parameters are an old value's parts in their declaration's order, and its return type is the new type. Every declaration naming the old type takes the new one. |

- **The owner** is `value = Owner.class`, or `name = "binary.Name"` when the type is gone and no class literal of it
  compiles. Give exactly one of the two.
- **The body** is one `return` of an expression, or one statement for a `void` rule.
- **An old parameter type that is gone** is written as the type its own `TYPE` rule returns.
- **Use each parameter once.** A use whose part does something, such as calling a method, is left as written for
  review when the body uses that parameter twice, not at all, only under a condition or in a lambda, or before a
  parameter that comes earlier in the call. Lambdas, method references, a value's factory
  (`List.of`, `Duration.ofMillis`) and records are exempt, so a body may still drop them.
- **A varargs element** takes a varargs last parameter: a call's trailing arguments go where it stands.
- **A managed value** the rule changes is written beside the original as a copy marked `@Migrated`, and the original
  stays until its author switches the uses. Any other use is rewritten in place.

## When nothing replaces it

Some elements go with nothing in their place. Mark such an element `@Migrate.Dropped` in release N, with one sentence
for the bot's author, instead of writing a rule:

```java
@Deprecated(forRemoval = true)
@Migrate.Dropped("popups are handled by the run itself now")
public Run popups(Runnable popups) { … }
```

When a bot upgrades past release N+1, Studio lists each use of the element with "dropped by *your plugin*: *your
sentence*", and its author changes those uses by hand or lets Studio's default repair mark them.

`botmaker plugin validate` refuses each element deprecated for removal that has no rule, no body that is one, and no
such mark: the release that deletes it would be too late to say what replaces it. Only what a bot can name counts:
public elements, and protected ones of a class it may extend, outside your plugin class's own package and any
`internal` package.

## Removing an element

`botmaker plugin validate` compares your build with your last release (the newest tag older than the version you
build) and refuses one that removes an element that release did not deprecate for removal with a rule, a body that is
one, or `@Migrate.Dropped`. A member moved to a superclass is not removed, nor one whose return type alone changed.

To remove something outright, without the release in between, list it in your pom:

```xml
<properties>
    <botmaker.removed>com.example.api.OldThing com.example.api.legacy.*</botmaker.removed>
</properties>
```

Each entry is a type's binary name, or a package followed by `.*` (that package and the ones below it). Only whole
types are removed this way: a method or field gone from a class that stays still needs the release in between. A bot
that used it gets Studio's default repair. An entry that removes nothing is a warning, so take it out after the
release.

## Listing what you owe

`botmaker plugin migrate`, in your plugin's folder, builds the plugin and lists each element it deprecates for
removal, and each one gone since your last release, with how it stands: its own body is its rule, a rule names it,
it is dropped, or it is open and why.

On a terminal it then asks about each open one:

- **write the rule**: the rule's signature goes into your plugin's `Migrations` class, which is made beside your plugin
  class when there is none. Fill in its body;
- **drop it**: `@Migrate.Dropped("…")` goes on the element, with the sentence you type;
- **restore it**, for a method, constructor or field you removed too early from a class that is still there: its
  declaration comes back from your last release's sources jar, deprecated for removal. The plugin is compiled
  afterwards, and the file is put back as it was if it fails. Run the command again to write a rule for it or drop it.
  A whole class is named, never restored;
- or leave it.

Without a terminal (in CI, say), or with `--list`, it only lists, and exits 1 while one is open.

## Trying a rule

Build release N into your local Maven repository, and open a bot that uses the old element with **Dev mode** on
([Make and publish a plugin](/docs/how-to/make-a-plugin/#3-try-it-in-studio)). **Project ▸ Migrate…** lists each use
and the rule that rewrites it. [How upgrades repair a program](/docs/explanation/upgrades/) explains what Studio does
with the rest.
