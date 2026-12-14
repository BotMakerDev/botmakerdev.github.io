---
title: Edit a value as the bot wrote it
description: Read and change a value's calls with Expr, so a call, constant, parameter or comment your editor leaves alone stays in the bot.
sidebar:
  order: 7
---

A bot writes your plugin's value as calls: `Greeting.to("world").times(2)`. Your editor or tool should change those
calls, not rebuild the value. A rebuilt object forgets that the bot wrote `.times(2)`, named `Pictures.OK` rather than
an equal picture, or put a comment between two calls, and Studio could not write it back without guessing. So Studio
hands you the value as the bot wrote it, an `Expr<T>`, and writes back only the parts you changed.

## Read it

A method reference names a call. When the name is overloaded, as a record's `times()` accessor beside its
`times(int)` link, javac cannot tell which you mean: name it once by a typed constant.

```java
static final Ref.Of2<Greeting, Integer, Greeting> TIMES = Greeting::times;

Expr<Greeting> greeting = ctx.expression(Greeting.class);
Greeting now = greeting.value();       // to show; throws Expr.Unreadable when it cannot be evaluated
boolean twice = greeting.has(TIMES);   // does the bot call .times(…)?
Optional<Expr<Integer>> times = greeting.arg(TIMES);
```

A part the bot names rather than builds, such as a constant or a parameter, has a `label()` to show (`Pictures.OK`,
`Farm › name`). A part Studio keeps exactly as written, such as `base * 2`, is `kept()`: show its label and leave it.

## Change it

Every change answers a new `Expr`; nothing is written until you hand it back with `ctx.set(edited)`. Name each call
by a method reference, so javac checks it and a rename in your IDE follows:

```java
ctx.set(greeting.set(TIMES, Expr.of(3)));                // replace or add .times(3)
ctx.set(greeting.remove(TIMES));                          // drop it
ctx.set(greeting.made(Greeting::to, Expr.of("Ann")));    // new factory call, every call after it kept
```

An argument is an `Expr` too: `Expr.of(5)` for a plain value, `Expr.call(Do::press, ok)` for a call, or a constant
or parameter the host lists (`services.constants(Picture.class)`), so the bot keeps naming it. A varargs call takes
its elements as one list, `add(Do::serves, List.of(a, b))`. A step that is not a public method of your type throws
`IllegalArgumentException` as you edit. `ctx.set` answers a sentence when the write would not compile, and writes
nothing: show it (`ifPresent(ctx.services()::status)`), or the author sees nothing happen.

## Test it

Keep the edit in a plain method, then test it the way Studio runs it, with `Exprs` from `botmaker-plugin-host`. Your
pom declares `botmaker-plugin-host` and `botmaker-java` at `test`, with no version: `botmaker-plugin-parent` pins
both.

```java
String java = "Greeting.to(\"world\").times(2)";
Expr<Greeting> greeting = Exprs.read(Greeting.class, java);
assertEquals("Greeting.to(\"Ann\").times(2)", Exprs.write(GreetingEditor.renamed(greeting, "Ann"), java));
```

`Exprs.write(expr, java)` writes the edit over the Java it was read from, keeping spacing and comments; `Exprs.write(expr)`
writes it whole. A bot's constants and parameters do not read in a test: build those parts with `Expr.of` and
`Expr.call`. The example plugin that `botmaker plugin new` copies does exactly this in `GreetingEditorTest`.
