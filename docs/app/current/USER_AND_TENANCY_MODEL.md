# User and tenancy model

**Status: Current — Reference**

The production design authorizes one user. Browser data is UID-scoped; the Function maps one bearer credential to one server-configured UID and exposes no caller-selected UID. Profile, readiness, settings, locations, workouts, imports, and program data belong to that account. Shared catalog data is not a tenant boundary.

This document does not define multi-user roles, coaching access, migration, or isolation beyond current rules. Those decisions remain backlog.
