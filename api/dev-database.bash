docker run -d \
  --name connectitude-sql-dev \
  -e "ACCEPT_EULA=Y" \
  -e "SA_PASSWORD=YourStrongPassw0rd" \
  -p 1433:1433 \
  mcr.microsoft.com/mssql/server:2022-latest