# Facilio API — .NET 10, for Render (connects to Neon PostgreSQL).
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY backend/ ./backend/
RUN dotnet restore backend/src/Facilio.API/Facilio.API.csproj
RUN dotnet publish backend/src/Facilio.API/Facilio.API.csproj -c Release -o /app/publish /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:10.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish ./
# Migrations run on startup; the PostgreSQL set lives beside the app (ContentRoot/database/migrations-pg).
COPY backend/database/migrations-pg ./database/migrations-pg
COPY backend/database/site ./database/site
ENV ASPNETCORE_ENVIRONMENT=Production
# Render provides $PORT at runtime; bind to it (fall back to 8080 for local runs).
ENTRYPOINT ["sh", "-c", "dotnet Facilio.API.dll --urls http://0.0.0.0:${PORT:-8080}"]
