# Lab04 Glossary - Unicode Normalization

## Unicode code point

A numeric value assigned to a Unicode character, commonly written as `U+XXXX`. For example, `U+0041` is Latin capital letter `A`.

Lab example: in `café`, the final composed character is code point `U+00E9`; in `café`, the accent is a separate code point `U+0301`.

## Grapheme

A user-perceived character. One grapheme can contain multiple code points, such as `e` plus a combining acute accent.

Lab example: the final visible character in both `café` and `café` looks like one grapheme, even though the second form uses `e` (`U+0065`) plus combining acute accent (`U+0301`).

## UTF-8

A byte encoding for Unicode. ASCII characters use one byte, while many other characters use multiple bytes.

Lab example: composed `é` uses UTF-8 bytes `0xC3 0xA9`, while the combining acute accent in `café` uses bytes `0xCC 0x81`.

## NFC

Normalization Form Canonical Composition. NFC composes canonical equivalents where possible, such as `e` plus a combining acute accent becoming `é`.

Lab example: raw decomposed `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`) becomes canonical composed `café` (`U+0063 U+0061 U+0066 U+00E9`).

## NFD

Normalization Form Canonical Decomposition. NFD decomposes canonical equivalents, such as `é` becoming `e` plus a combining acute accent.

Lab example: raw composed `café` (`U+0063 U+0061 U+0066 U+00E9`) becomes decomposed `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`).

## NFKC

Normalization Form Compatibility Composition. NFKC can fold compatibility characters into more ordinary forms, such as fullwidth Latin letters becoming ASCII-like letters.

Lab example: raw fullwidth `ａｄｍｉｎ` can become canonical `admin`, and raw Kelvin sign `K` can become canonical `K`.

## NFKD

Normalization Form Compatibility Decomposition. NFKD performs compatibility decomposition and leaves decomposed sequences.

Lab example: raw Kelvin sign `K` has compatibility meaning as `K`, so NFKD exposes the ordinary `K` representation before any later composition step.

## Canonicalization

The process of converting input into one selected representation before comparison, lookup, authorization, or storage.

Lab example: in CP1, the raw usernames `café` and `café` are different raw strings, but after normalization they can share the same canonical account key.

## Homoglyph

A character that visually resembles another character. Homoglyphs can mislead humans even when software sees different code points.

Lab example: Latin `a` (`U+0061`) and Cyrillic `а` (`U+0430`) can look similar in a username even though they are different code points.

## Confusable

A Unicode security term for characters or strings that can be mistaken for each other. Confusables are related to visual spoofing and are not fully solved by normalization.

Lab example: `pаypal` with Cyrillic `а` can be confused with `paypal`, so secure mode treats this as sensitive account-ID input.

## URL decoding

The process of converting percent-encoded URL bytes, such as `%2F`, into characters. Security-sensitive URL decoding should be explicit, performed once, and validated before routing or authorization.

Lab example: CP2 uses `%EF%BC%8F`, which URL-decodes to the fullwidth slash `／`; later compatibility normalization can change routing meaning if policy checked only the raw path.

## Mixed script

A string that combines scripts such as Latin, Greek, and Cyrillic. Mixed scripts can be legitimate in display text, but sensitive account IDs often need tighter policy.

Lab example: `pаypal` mixes Latin letters with Cyrillic `а`, so it is more sensitive than a single-script learner name.

## Canonical key

The normalized value used for identity lookup or uniqueness checks. In this lab, secure mode stores account identities by a canonical key instead of a raw username.

Lab example: both raw forms `café` (`U+0063 U+0061 U+0066 U+00E9`) and `café` (`U+0063 U+0061 U+0066 U+0065 U+0301`) can map to the canonical key `café`.
