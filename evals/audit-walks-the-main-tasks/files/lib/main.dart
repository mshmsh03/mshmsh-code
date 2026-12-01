import 'package:flutter/material.dart';

import 'data/till_repo.dart';
import 'screens/products_screen.dart';
import 'screens/sale_screen.dart';

void main() {
  runApp(CafeTill(repo: LocalTillRepo()));
}

class CafeTill extends StatelessWidget {
  const CafeTill({super.key, required this.repo});

  final TillRepo repo;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Cafe Till',
      theme: ThemeData(colorSchemeSeed: const Color(0xFF6B4226)),
      routes: {
        '/': (_) => SaleScreen(repo: repo),
        '/products': (_) => ProductsScreen(repo: repo),
      },
    );
  }
}
